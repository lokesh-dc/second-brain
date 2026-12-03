"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lightbulb, Pin, Plus } from "lucide-react";
import { toast } from "sonner";
import { addIdeaNote, saveIdeaDetails } from "@/actions/ideas";
import { IDEA_STATUSES, type IdeaDetails, type IdeaNote, type IdeaStatus } from "@/constants/ideas";
import { formatAppDate } from "@/lib/dates";
import type { Entry } from "@/types";
import { useCapture } from "@/components/capture";

type Idea = { entry: Entry; details?: IdeaDetails; notes: IdeaNote[] };

function IdeaCard({ idea }: { idea: Idea }) {
  const router = useRouter();
  const [status, setStatus] = useState<IdeaStatus>(idea.details?.status ?? "raw");
  const [pinned, setPinned] = useState(idea.details?.pinned ?? false);
  const [project, setProject] = useState(idea.details?.project ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const result = await saveIdeaDetails(idea.entry.id, { status, pinned, project });
      if (!result.ok) toast.error(result.error ?? "Could not save idea.");
      else { toast.success("Idea updated"); router.refresh(); }
    } catch { toast.error("Could not save idea."); }
    finally { setSaving(false); }
  };

  const addNote = async () => {
    if (!note.trim()) return;
    setAdding(true);
    try {
      const result = await addIdeaNote(idea.entry.id, note);
      if (!result.ok) toast.error(result.error ?? "Could not save note.");
      else { setNote(""); toast.success("Note added"); router.refresh(); }
    } catch { toast.error("Could not save note."); }
    finally { setAdding(false); }
  };

  return (
    <article className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink-3">{formatAppDate(idea.entry.occurred_at, { day: "numeric", month: "short", year: "numeric" })}</p>
          <h2 className="mt-2 text-base font-semibold leading-relaxed text-ink">{idea.entry.summary || idea.entry.raw_text}</h2>
          {idea.entry.summary && idea.entry.raw_text !== idea.entry.summary && (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{idea.entry.raw_text}</p>
          )}
        </div>
        <button type="button" onClick={() => setPinned(!pinned)} aria-label={pinned ? "Unpin idea; save changes to apply" : "Pin idea; save changes to apply"} aria-pressed={pinned}
          className={`rounded-full p-2 ${pinned ? "bg-brand/10 text-brand" : "text-ink-3 hover:bg-paper"}`}>
          <Pin size={18} fill={pinned ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-ink-3">Status
          <select value={status} onChange={(e) => setStatus(e.target.value as IdeaStatus)} className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm capitalize text-ink">
            {IDEA_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-3">Project <span className="font-normal">(optional)</span>
          <input value={project} maxLength={120} onChange={(e) => setProject(e.target.value)} placeholder="e.g. Mindrop" className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink" />
        </label>
      </div>
      <button type="button" onClick={save} disabled={saving} className="mt-3 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
      <details className="mt-5 border-t border-line pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink">Follow-up notes · {idea.notes.length}</summary>
        {idea.notes.length > 0 && <ul className="mt-3 space-y-2">{idea.notes.map((item) => (
          <li key={item.id} className="rounded-xl bg-paper p-3 text-sm text-ink-2">
            <p className="whitespace-pre-wrap">{item.body}</p>
            <p className="mt-1 text-xs text-ink-3">{formatAppDate(item.created_at, { day: "numeric", month: "short", year: "numeric" })}</p>
          </li>
        ))}</ul>}
        <textarea value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Add a thought or next step…" aria-label="Follow-up note" className="mt-3 w-full resize-y rounded-xl border border-line bg-paper p-3 text-sm text-ink" />
        <button type="button" onClick={addNote} disabled={adding || !note.trim()} className="mt-2 rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink disabled:opacity-50">{adding ? "Adding…" : "Add note"}</button>
      </details>
    </article>
  );
}

export default function IdeasScreen({ entries, details, notes, revisitBefore, error = false }: {
  entries: Entry[]; details: IdeaDetails[]; notes: IdeaNote[]; revisitBefore: string; error?: boolean;
}) {
  const { open } = useCapture();
  const [filter, setFilter] = useState<IdeaStatus | "all" | "revisit">("all");
  const [query, setQuery] = useState("");
  const ideas = useMemo(() => entries.map((entry) => ({
    entry,
    details: details.find((item) => item.entry_id === entry.id),
    notes: notes.filter((item) => item.entry_id === entry.id),
  })), [entries, details, notes]);
  const needsRevisit = ({ entry, details: item, notes: ideaNotes }: Idea) =>
    item?.status !== "archived" &&
    Math.max(new Date(item?.updated_at ?? entry.timestamp).getTime(),
      ...ideaNotes.map((note) => new Date(note.created_at).getTime())) <= new Date(revisitBefore).getTime();
  const visible = ideas.filter((idea) => {
    const { entry, details: item, notes: ideaNotes } = idea;
    return (filter === "all" ? item?.status !== "archived" : filter === "revisit" ? needsRevisit(idea) : (item?.status ?? "raw") === filter) &&
    `${entry.raw_text} ${entry.summary ?? ""} ${item?.project ?? ""} ${ideaNotes.map((note) => note.body).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a, b) => Number(b.details?.pinned ?? false) - Number(a.details?.pinned ?? false));
  const revisit = ideas.filter(needsRevisit).length;

  return (
    <main className="mx-auto max-w-lg px-5 pb-48 pt-8 md:max-w-none 2xl:max-w-[1440px] md:px-8 md:pb-16">
      <header className="border-b border-line pb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">Capture · Explore · Build</p>
        <div className="mt-2 flex items-center justify-between gap-4">
          <h1 className="font-display text-[32px] tracking-tight text-ink">ideas<span className="text-brand">.</span></h1>
          <button onClick={open} className="flex items-center gap-1 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"><Plus size={15} /> New drop</button>
        </div>
        <p className="mt-2 text-sm text-ink-2">Give your thoughts somewhere to grow.</p>
      </header>
      {error ? <p role="alert" className="mt-8 text-sm text-danger">Couldn’t load your ideas. Please refresh and try again.</p> : ideas.length === 0 ? (
        <div className="py-16 text-center"><Lightbulb className="mx-auto text-brand" size={32} /><p className="mt-4 font-display text-2xl">Your next idea starts here.</p><p className="mt-2 text-sm text-ink-2">Drop a thought and select Ideas to find it here.</p></div>
      ) : <>
        {revisit > 0 && <button type="button" onClick={() => setFilter("revisit")} className="mt-5 w-full rounded-2xl bg-brand/10 p-4 text-left text-sm text-ink"><strong>{revisit}</strong> active {revisit === 1 ? "idea hasn’t" : "ideas haven’t"} been updated in two weeks. <span className="font-semibold underline">Take another look</span></button>}
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ideas or projects…" aria-label="Search ideas" className="mt-5 w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm" />
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Filter ideas by status">
          {(["all", ...IDEA_STATUSES] as const).map((value) => <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${filter === value ? "bg-ink text-white" : "border border-line bg-white text-ink-2"}`}>{value === "all" ? "Active" : value}</button>)}
        </div>
        {visible.length === 0 ? <p className="py-12 text-center text-sm text-ink-3">No ideas match this view.</p> : <div className="mt-5 grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">{visible.map((idea) => <IdeaCard key={idea.entry.id} idea={idea} />)}</div>}
      </>}
    </main>
  );
}
