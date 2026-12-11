"use client";

import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/primitives";
import type { Note } from "@/lib/types";
import { saveNote } from "./actions";

export function NoteEditor({ note }: { note?: Note }) {
  return (
    <ActionForm action={saveNote} reset={!note}>
      {note ? <input type="hidden" name="id" value={note.id} /> : null}
      <Field label="Título">
        <Input name="title" defaultValue={note?.title ?? ""} placeholder="Opcional" />
      </Field>
      <Field label="Texto">
        <Textarea name="body" defaultValue={note?.body ?? ""} className="min-h-48" required />
      </Field>
      <SubmitButton>Salvar nota</SubmitButton>
    </ActionForm>
  );
}
