"use client";

import { saveHabitLogOffline } from "@/features/habits/actions";
import { logWaterOffline } from "@/features/health/actions";
import { saveSetOffline } from "@/features/training/actions";
import { registerSender } from "./queue";

/** Registra os "enviadores" para que a fila possa ser esvaziada em qualquer tela. */
export function registerAllSenders() {
  registerSender("water", (p) => logWaterOffline(p));
  registerSender("habit", (p) => saveHabitLogOffline(p));
  registerSender("set", (p) => saveSetOffline(p));
}
