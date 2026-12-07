import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ContactsPanel from "@/components/contacts-panel";

export default function ContactsPage() {
  return <main className="mx-auto max-w-5xl px-5 pb-36 pt-8 md:px-8">
    <Link href="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-3"><ArrowLeft size={16} /> Home</Link>
    <h1 className="mt-5 font-display text-4xl">Contacts<span className="text-brand">.</span></h1>
    <ContactsPanel />
  </main>;
}
