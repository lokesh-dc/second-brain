"use client";

import { useEffect, useRef } from "react";
import { useModalViewport } from "@/hooks/use-modal-viewport";
import { X } from "lucide-react";

export default function FormModal({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useModalViewport(ref, open);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    return () => { if (dialog.open) dialog.close(); };
  }, [open]);

  return <dialog ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} className="form-modal fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-[28px] border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/45">
    <div className={footer ? "modal-frame flex max-h-[90dvh] flex-col" : "p-6 pb-[calc(var(--modal-safe-bottom,env(safe-area-inset-bottom,0px))+24px)] sm:p-7"}>
      <div className={footer ? "flex shrink-0 items-center justify-between gap-4 px-6 pb-4 pt-6 sm:px-7" : "mb-5 flex items-center justify-between gap-4"}><h2 className="font-display text-2xl">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-3 hover:bg-white"><X size={18} /></button></div>
      {footer ? <><div className="min-h-0 overflow-y-auto px-6 pb-6 sm:px-7">{children}</div><div className="shrink-0 border-t border-line bg-paper px-6 pb-[calc(var(--modal-safe-bottom,env(safe-area-inset-bottom,0px))+16px)] pt-4 sm:px-7 sm:pb-5">{footer}</div></> : children}
    </div>
  </dialog>;
}
