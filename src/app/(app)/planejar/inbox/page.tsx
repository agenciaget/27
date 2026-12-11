import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { toLocalDate, formatShort } from "@/domain/dates";
import { archiveNote, convertInbox } from "@/features/planning/actions";
import { InboxForm } from "@/features/planning/forms";
import { NoteEditor } from "@/features/planning/note-editor";
import { getContext, rows } from "@/lib/session";
import type { InboxItem, Note } from "@/lib/types";

export const metadata: Metadata = { title: "Caixa de entrada" };

const TARGETS = [
  ["task", "Tarefa"],
  ["goal", "Objetivo"],
  ["project", "Projeto"],
  ["event", "Evento"],
  ["purchase", "Compra"],
  ["note", "Nota"],
] as const;

export default async function InboxPage() {
  const { supabase, tz } = await getContext();
  const [items, notes] = await Promise.all([
    supabase.from("inbox_items").select("*").is("processed_at", null).order("created_at", { ascending: false }).then((r) => rows<InboxItem>(r)),
    supabase.from("notes").select("*").is("archived_at", null).order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(50).then((r) => rows<Note>(r)),
  ]);

  return (
    <>
      <PageHeader title="Caixa de entrada" subtitle="Capture agora, organize depois." />
      <div className="mb-8 rounded-2xl border border-line bg-surface p-5">
        <InboxForm />
      </div>
      <Section title={`Para organizar (${items.length})`}>
        {items.length ? (
          <List>
            {items.map((it) => (
              <ListItem key={it.id} className="flex-col items-stretch gap-3">
                <div>
                  <p className="whitespace-pre-line text-[15px]">{it.content}</p>
                  <Muted className="text-xs">{formatShort(toLocalDate(it.created_at, tz))}</Muted>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TARGETS.map(([to, label]) => (
                    <ActionButton key={to} action={convertInbox.bind(null, it.id, to)} variant="outline" size="sm">
                      {label}
                    </ActionButton>
                  ))}
                  <ActionButton action={convertInbox.bind(null, it.id, "discarded")} size="sm">
                    Descartar
                  </ActionButton>
                </div>
              </ListItem>
            ))}
          </List>
        ) : (
          <Empty title="Caixa vazia">Tudo organizado. Use o botão + para capturar ideias rapidamente.</Empty>
        )}
      </Section>
      <Section
        title="Notas"
        action={
          <Dialog title="Nova nota" trigger={<button className="text-sm text-accent">+ Nota</button>}>
            <NoteEditor />
          </Dialog>
        }
      >
        {notes.length ? (
          <List>
            {notes.map((n) => (
              <ListItem key={n.id}>
                <Dialog
                  title="Nota"
                  trigger={
                    <button className="min-w-0 flex-1 text-left">
                      {n.title ? <div className="font-medium">{n.title}</div> : null}
                      <div className="line-clamp-2 text-sm text-muted">{n.body}</div>
                    </button>
                  }
                >
                  <NoteEditor note={n} />
                </Dialog>
                <ActionButton action={archiveNote.bind(null, n.id)} title="Arquivar">
                  Arquivar
                </ActionButton>
              </ListItem>
            ))}
          </List>
        ) : (
          <Muted>Notas convertidas da caixa de entrada aparecem aqui.</Muted>
        )}
      </Section>
    </>
  );
}
