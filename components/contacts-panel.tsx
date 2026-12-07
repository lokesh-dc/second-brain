"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AtSign, Phone, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { deleteContact, getContacts, saveContact } from "@/actions/contacts";
import { useCapture } from "@/components/capture";
import CardActionsMenu from "@/components/card-actions-menu";
import FormModal from "@/components/form-modal";
import type { Contact } from "@/types";
import type { ContactInput } from "@/lib/contacts";

const field = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-brand";

export default function ContactsPanel({ tripId }: { tripId?: string }) {
  const { trips } = useCapture();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Contact | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<ContactInput>({ name: "", phone: "", instagram: "", notes: "", tripId: tripId || "" });
  const load = useCallback(async () => {
    try {
      const result = await getContacts(tripId);
      setContacts(result.contacts); setError(result.error || "");
    } catch { setError("Couldn't load contacts. Please try again."); } finally { setLoading(false); }
  }, [tripId]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  function openForm(contact?: Contact) {
    setEditing(contact || null);
    setForm({ name: contact?.name || "", phone: contact?.phone || "", instagram: contact?.instagram || "", notes: contact?.notes || "", tripId: contact ? contact.trip_id || "" : tripId || "" });
    setFormOpen(true);
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (busy) return; setBusy(true);
    try {
      const result = await saveContact(form, editing?.id);
      if (result.error || !result.contact) { toast.error(result.error || "Couldn't save contact."); return; }
      const saved = result.contact;
      setContacts((previous) => [...previous.filter((contact) => contact.id !== saved.id), ...(!tripId || saved.trip_id === tripId ? [saved] : [])].sort((a, b) => a.name.localeCompare(b.name)));
      setFormOpen(false); toast.success(editing ? "Contact updated" : "Contact saved");
    } catch { toast.error("Couldn't save contact."); } finally { setBusy(false); }
  }
  async function remove() {
    if (!deleting || busy) return; setBusy(true);
    try {
      const result = await deleteContact(deleting.id);
      if (result.error) { toast.error(result.error); return; }
      setContacts((previous) => previous.filter((contact) => contact.id !== deleting.id));
      setDeleting(null); toast.success("Contact deleted");
    } catch { toast.error("Couldn't delete contact."); } finally { setBusy(false); }
  }
  const normalized = query.trim().toLowerCase();
  const visible = contacts.filter((contact) => [contact.name, contact.phone, contact.instagram, contact.notes, trips.find((trip) => trip.id === contact.trip_id)?.name].some((value) => value?.toLowerCase().includes(normalized)));

  return <section aria-label={tripId ? "Trip contacts" : "Saved contacts"} className={tripId ? "mt-7 rounded-3xl border border-line bg-white p-5 sm:p-6" : "mt-6"}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-display text-2xl"><Users size={21} className="text-brand" />{tripId ? "Trip contacts" : "Your people"}</h2><p className="mt-1 text-sm text-ink-3">{tripId ? "People to reach during this trip or long after." : "Names, numbers and Instagram handles worth keeping."}</p></div><button onClick={() => openForm()} className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} /> Add contact</button></div>
    {tripId && <Link href="/contacts" className="mt-3 inline-block text-xs font-semibold text-brand">View all saved contacts →</Link>}
    <label className="relative mt-4 block"><Search size={16} className="absolute left-3 top-3.5 text-ink-3" /><input aria-label="Search contacts" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, number or notes" className={`${field} pl-9`} /></label>
    {loading ? <p className="py-5 text-sm text-ink-3">Loading contacts…</p> : error ? <p role="alert" className="py-5 text-sm text-red-600">{error} <button onClick={() => void load()} className="underline">Retry</button></p> : <div className="mt-4 grid gap-3 sm:grid-cols-2">{visible.map((contact) => {
      const trip = trips.find((item) => item.id === contact.trip_id);
      return <article key={contact.id} className="min-w-0 rounded-2xl border border-line bg-paper/40 p-4"><div className="flex items-start justify-between gap-2"><h3 className="break-words text-base font-semibold text-ink">{contact.name}</h3><CardActionsMenu label={contact.name} disabled={busy} onEdit={() => openForm(contact)} onDelete={() => setDeleting(contact)} /></div>
        {trip && !tripId && <Link href={`/trips/${trip.id}`} className="text-xs font-semibold text-brand">{trip.name}</Link>}
        <div className="mt-3 flex flex-col items-start gap-2">{contact.phone && <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`} className="inline-flex max-w-full items-center gap-2 break-all text-sm font-medium text-ink"><Phone size={15} className="shrink-0 text-brand" />{contact.phone}</a>}{contact.instagram && <a href={`https://www.instagram.com/${encodeURIComponent(contact.instagram)}/`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-2 break-all text-sm font-medium text-ink"><AtSign size={15} className="shrink-0 text-brand" />@{contact.instagram}</a>}</div>
        {contact.notes && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink-2">{contact.notes}</p>}
      </article>;
    })}{visible.length === 0 && <p className="py-4 text-sm text-ink-3 sm:col-span-2">{normalized ? "No contacts match your search." : "Save a guide, driver, host or someone you met along the way."}</p>}</div>}
    <FormModal open={formOpen} title={editing ? "Edit contact" : "Add contact"} onClose={() => { if (!busy) setFormOpen(false); }}>
      <form onSubmit={save} className="space-y-4"><label className="block text-xs font-semibold text-ink-2">Name<input autoFocus required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} placeholder="Name or nickname" /></label>
        <label className="block text-xs font-semibold text-ink-2">Mobile number<input type="tel" maxLength={80} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={field} placeholder="Include country code, e.g. +91" /></label>
        <label className="block text-xs font-semibold text-ink-2">Instagram handle<input maxLength={31} autoCapitalize="none" spellCheck={false} value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} className={field} placeholder="@username" /></label><p className="text-xs text-ink-3">Add a mobile number, Instagram handle, or both.</p>
        <label className="block text-xs font-semibold text-ink-2">Trip · optional<select value={form.tripId} onChange={(e) => setForm({ ...form, tripId: e.target.value })} className={field}><option value="">No trip</option>{trips.map((trip) => <option key={trip.id} value={trip.id}>{trip.name}{trip.ended_at ? " (ended)" : ""}</option>)}</select></label>
        <label className="block text-xs font-semibold text-ink-2">Notes · optional<textarea maxLength={2000} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={field} placeholder="Where you met, what they do, or why to call" /></label>
        <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={() => setFormOpen(false)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">Cancel</button><button disabled={busy} className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save contact"}</button></div>
      </form>
    </FormModal>
    <FormModal open={!!deleting} title="Delete contact?" onClose={() => { if (!busy) setDeleting(null); }}><p className="text-sm text-ink-2">Delete {deleting?.name} from your saved contacts? This cannot be undone.</p><div className="mt-5 flex justify-end gap-3"><button disabled={busy} onClick={() => setDeleting(null)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">Cancel</button><button disabled={busy} onClick={() => void remove()} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Deleting…" : "Delete contact"}</button></div></FormModal>
  </section>;
}
