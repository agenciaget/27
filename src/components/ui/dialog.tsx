"use client";

import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "./primitives";

const DialogContext = createContext<{ close: () => void } | null>(null);

export function useDialog() {
  return useContext(DialogContext);
}

/**
 * Diálogo acessível com <dialog> nativo. No celular abre como "sheet" a partir de baixo.
 * `trigger` é renderizado como botão; ou controle via `open`/`onOpenChange`.
 */
export function Dialog({
  trigger,
  title,
  description,
  children,
  open: controlledOpen,
  onOpenChange,
  triggerClassName,
  wide,
}: {
  trigger?: ReactNode;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerClassName?: string;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = useCallback(
    (v: boolean) => {
      if (controlledOpen === undefined) setInnerOpen(v);
      onOpenChange?.(v);
    },
    [controlledOpen, onOpenChange],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const close = useCallback(() => setOpen(false), [setOpen]);

  return (
    <>
      {trigger ? (
        <span className={cn("contents", triggerClassName)} onClick={() => setOpen(true)}>
          {trigger}
        </span>
      ) : null}
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className={cn(
          "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl border border-line bg-surface p-0 shadow-2xl",
          "sm:m-auto sm:max-h-[85dvh] sm:rounded-3xl",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        {open ? (
          <DialogContext.Provider value={{ close }}>
            <div className="flex max-h-[92dvh] flex-col sm:max-h-[85dvh]">
              <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
                <div>
                  <h2 className="text-lg font-semibold">{title}</h2>
                  {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
                </div>
                <button
                  type="button"
                  onClick={close}
                  className="-mr-2 -mt-1 rounded-lg p-2 text-muted hover:bg-surface-2"
                  aria-label="Fechar"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="pb-safe overflow-y-auto px-5 pb-5">{children}</div>
            </div>
          </DialogContext.Provider>
        ) : null}
      </dialog>
    </>
  );
}
