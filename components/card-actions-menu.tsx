"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";

export default function CardActionsMenu({ label, disabled, onEdit, onDelete }: { label: string; disabled?: boolean; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  function choose(action: () => void) { setOpen(false); trigger.current?.focus(); action(); }
  return <div ref={root} className="relative shrink-0" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
    <button ref={trigger} type="button" disabled={disabled} aria-label={`Options for ${label}`} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} className="grid h-9 w-9 place-items-center rounded-full text-ink-3 hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"><MoreVertical size={20} /></button>
    {open && <div ref={menu} id={id} role="menu" aria-label={`Actions for ${label}`} className="absolute right-0 top-10 z-30 w-36 rounded-xl border border-line bg-white p-1 shadow-xl" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const buttons = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }
    }}><button role="menuitem" onClick={() => choose(onEdit)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-paper focus:bg-paper focus:outline-none"><Pencil size={15} />Edit</button><button role="menuitem" onClick={() => choose(onDelete)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 focus:bg-red-50 focus:outline-none"><Trash2 size={15} />Delete</button></div>}
  </div>;
}
