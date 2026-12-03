"use client";

import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { HomeWidgets } from "@/actions/home";

export default function HomeWidgets({ widgets }: { widgets: HomeWidgets }) {
  return <section aria-label="Your collection at a glance" className="space-y-3">
    <div className="rounded-[24px] border border-line bg-white p-5">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-3">A little at a time</p>
      <h2 className="mt-2 font-display text-2xl text-ink">Your everyday collection<span className="text-brand">.</span></h2>
      <div className="mt-5 grid grid-cols-3 gap-3 border-y border-line py-4">
        {[{ label: "Today", value: widgets.todayCount }, { label: "This week", value: widgets.weekCount }, { label: "All time", value: widgets.totalDrops }].map((stat) => <div key={stat.label}><p className="text-2xl font-semibold tabular-nums text-ink">{stat.value}</p><p className="mt-1 text-[11px] text-ink-3">{stat.label}</p></div>)}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-ink-2">{widgets.todayCount ? "A moment saved is one less thing to keep in your head." : "Something worth remembering? One line is enough."}</p>
    </div>
    {widgets.briefing && <Link href="/insights" className="group block rounded-[24px] border border-line bg-white p-5 transition-colors hover:border-brand/40"><div className="flex items-center justify-between"><h2 className="flex items-center gap-1.5 text-xs font-semibold text-brand"><Sparkles size={14} /> Today’s recap</h2><ArrowUpRight size={16} className="text-ink-3" /></div><p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-2">{widgets.briefing.narrative}</p><span className="mt-4 block text-xs font-semibold text-ink">Read your insights</span></Link>}
  </section>;
}
