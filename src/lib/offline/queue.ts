"use client";

import Dexie, { type Table } from "dexie";
import type { ActionResult } from "@/lib/actions";

/**
 * Fila offline para os três fluxos que precisam funcionar sem conexão:
 * água, registro de hábito e séries de treino. Cada item tem client_id (idempotência):
 * reenviar o mesmo item nunca duplica no servidor.
 */
export type PendingKind = "water" | "habit" | "set";

export interface PendingItem {
  id?: number;
  kind: PendingKind;
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
}

class OfflineDb extends Dexie {
  pending!: Table<PendingItem, number>;
  kv!: Table<{ key: string; value: unknown }, string>;
  constructor() {
    super("lifeos");
    this.version(1).stores({ pending: "++id, kind, createdAt", kv: "key" });
  }
}

let db: OfflineDb | null = null;
function getDb() {
  if (typeof indexedDB === "undefined") return null;
  db ??= new OfflineDb();
  return db;
}

type Sender = (payload: Record<string, unknown>) => Promise<ActionResult>;
const senders = new Map<PendingKind, Sender>();

export function registerSender(kind: PendingKind, fn: Sender) {
  senders.set(kind, fn);
}

const listeners = new Set<() => void>();
export function onQueueChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  listeners.forEach((l) => l());
}

export async function pendingCount(): Promise<number> {
  const d = getDb();
  return d ? d.pending.count() : 0;
}

function isNetworkError(e: unknown) {
  return e instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine);
}

/**
 * Envia agora se possível; se estiver offline (ou a rede falhar), guarda na fila.
 * Retorna `queued: true` quando ficou pendente.
 */
export async function sendOrQueue(
  kind: PendingKind,
  payload: Record<string, unknown>,
  send: Sender,
): Promise<{ ok: boolean; queued: boolean; error?: string }> {
  registerSender(kind, send);
  const d = getDb();
  if (typeof navigator !== "undefined" && !navigator.onLine && d) {
    await d.pending.add({ kind, payload, createdAt: Date.now(), attempts: 0 });
    emit();
    return { ok: true, queued: true };
  }
  try {
    const r = await send(payload);
    return r.ok ? { ok: true, queued: false } : { ok: false, queued: false, error: r.error };
  } catch (e) {
    if (isNetworkError(e) && d) {
      await d.pending.add({ kind, payload, createdAt: Date.now(), attempts: 0 });
      emit();
      return { ok: true, queued: true };
    }
    return { ok: false, queued: false, error: "Falha ao salvar" };
  }
}

let flushing = false;
/** Reenvia os pendentes em ordem. Erros de validação descartam o item (não há como corrigir). */
export async function flushQueue(): Promise<{ sent: number; dropped: number }> {
  const d = getDb();
  if (!d || flushing || (typeof navigator !== "undefined" && !navigator.onLine)) return { sent: 0, dropped: 0 };
  flushing = true;
  let sent = 0;
  let dropped = 0;
  try {
    const items = await d.pending.orderBy("createdAt").toArray();
    for (const item of items) {
      const send = senders.get(item.kind);
      if (!send) continue;
      try {
        const r = await send(item.payload);
        await d.pending.delete(item.id!);
        if (r.ok) sent++;
        else dropped++;
      } catch (e) {
        if (isNetworkError(e)) break;
        await d.pending.update(item.id!, { attempts: item.attempts + 1 });
        if (item.attempts + 1 >= 5) {
          await d.pending.delete(item.id!);
          dropped++;
        }
      }
    }
  } finally {
    flushing = false;
    emit();
  }
  return { sent, dropped };
}

/** Estado local simples (ex.: sessão de treino espelhada). */
export async function kvSet(key: string, value: unknown) {
  await getDb()?.kv.put({ key, value });
}
export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await getDb()?.kv.get(key))?.value as T | undefined;
}
