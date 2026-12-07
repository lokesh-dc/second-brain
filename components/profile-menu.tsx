"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ContactRound, Loader2, LogOut, Map, UserRound } from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/actions/profile";
import type { AccountProfile } from "@/lib/supabase/profile";
import ProfileAvatar from "./profile-avatar";

export default function ProfileMenu({ profile, compact = false }: { profile: AccountProfile; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const logout = async () => {
    if (pending) return;
    setPending(true);
    try {
      await signOut();
      setOpen(false);
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally { setPending(false); }
  };

  return <div ref={container} className={`relative ${compact ? "md:hidden" : "mb-3"}`} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }}>
    <button ref={trigger} type="button" aria-label="Open account options" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)} className={compact ? "flex rounded-full p-1 focus-visible:outline-2 focus-visible:outline-brand" : "flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand"}>
      <ProfileAvatar profile={profile} />
      {!compact && <><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{profile.name}</span><span className="block truncate text-[11px] text-ink-3">{profile.email || "Your account"}</span></span><ChevronDown size={14} className="shrink-0 text-ink-3" /></>}
    </button>
    {open && <div id={panelId} aria-label="Account options" className={`absolute z-50 w-64 max-w-[calc(100vw-40px)] overflow-hidden rounded-2xl border border-line bg-white p-2 shadow-xl ${compact ? "right-0 top-full mt-2" : "bottom-full left-0 mb-2"}`}>
      <div className="border-b border-line px-3 py-3"><p className="truncate text-sm font-semibold text-ink">{profile.name}</p>{profile.email && <p className="mt-1 truncate text-xs text-ink-3">{profile.email}</p>}</div>
      <Link href="/profile" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-ink-2 hover:bg-paper"><UserRound size={16} />Your profile</Link>
      <Link href="/trips" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-ink-2 hover:bg-paper"><Map size={16} />Trips</Link>
      <Link href="/contacts" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-ink-2 hover:bg-paper"><ContactRound size={16} />Contacts</Link>
      <button type="button" disabled={pending} onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-left text-sm font-medium text-danger hover:bg-danger/5 disabled:opacity-50">{pending ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}{pending ? "Signing out…" : "Sign out"}</button>
    </div>}
  </div>;
}
