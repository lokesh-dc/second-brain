"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Lightbulb, Search, Sparkles, Wallet, ArrowUpRight } from "lucide-react";

const moments = [
  { icon: BookOpen, label: "A little life update", text: "A slow morning, a good book, and a walk with no destination.", color: "#e8e4fb", ink: "#7066c1" },
  { icon: Lightbulb, label: "An idea worth keeping", text: "What if planning a weekend away felt as easy as sending a text?", color: "#fff0c9", ink: "#a66b15" },
  { icon: Wallet, label: "The everyday things", text: "Coffee with Sara · ₹240", color: "#dff2e9", ink: "#257b5c" },
];

export default function LandingPage() {
  const router = useRouter();
  const start = () => {
    document.cookie = "onboarding_complete=true; path=/; max-age=31536000; SameSite=Lax";
    router.push("/login");
  };

  return (
    <main className="min-h-screen bg-[#f9f8f5] text-[#21211f]">
      <header className="sticky top-0 z-50 border-b border-black/[0.06] bg-[#f9f8f5]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 md:px-10">
          <Link href="/" className="font-display text-[27px] italic tracking-tight">mindrop<span className="text-brand">.</span></Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-9 text-sm font-medium text-[#65645f] md:flex">
            <a href="#how" className="hover:text-black">How it works</a>
            <a href="#moments" className="hover:text-black">What to capture</a>
            <a href="#recall" className="hover:text-black">Find it again</a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/login" className="rounded-full px-2 py-2 text-sm font-semibold sm:px-4">Sign in</Link>
            <button onClick={start} className="rounded-full bg-[#242326] px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand">Get started</button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden px-5 pb-16 pt-16 md:px-10 md:pb-24 md:pt-24">
        <div aria-hidden className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-[#e9e5fa] blur-[100px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#dedbf0] bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#766db5]"><Sparkles size={14} /> A little space for your mind</p>
            <h1 className="mt-7 max-w-[10ch] font-display text-[clamp(3.5rem,7vw,6.5rem)] leading-[0.99] tracking-[-0.04em]">Life moves fast. <em className="font-normal text-[#8076c8]">Remember it.</em></h1>
            <p className="mt-7 max-w-[31rem] text-lg leading-8 text-[#65645f]">Your days, ideas, books and little expenses—all the things you want to remember, in one easy place.</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button onClick={start} className="rounded-full bg-[#242326] px-7 py-4 text-base font-semibold text-white transition hover:bg-brand">Start your first drop</button>
              <a href="#how" className="rounded-full border border-[#d9d7d1] bg-white/60 px-7 py-4 text-base font-semibold transition hover:border-[#8076c8]">See how it works</a>
            </div>
            <p className="mt-6 text-sm text-[#77756f]">No perfect words needed. Just start wherever you are.</p>
          </div>
          <div className="relative mx-auto w-full max-w-[620px]">
            <div className="absolute -inset-4 rotate-3 rounded-[3rem] bg-[#ded9f2]" />
            <div className="relative overflow-hidden rounded-[2.5rem] border border-white/80 bg-[#e9e7f8] shadow-[0_30px_80px_-35px_rgba(68,56,115,.35)]">
              <Image src="/mindrop-moments.svg" width={800} height={420} priority alt="Illustration of a journal and coffee, surrounded by little sparks of inspiration" className="h-auto w-full" />
              <div className="p-4 pt-0 sm:p-6 sm:pt-0">
                <div className="rounded-[1.5rem] bg-white p-5 shadow-[0_15px_40px_-20px_rgba(46,38,78,.3)] sm:p-6">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#8177c9]"><Sparkles size={15} /> A moment, saved</p>
                  <p className="mt-3 font-display text-xl leading-snug sm:text-2xl">“Read for a while, caught up with a friend, and had an idea.”</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-[#6b649d]"><span className="rounded-full bg-[#f0eefb] px-3 py-1.5">your day</span><span className="rounded-full bg-[#f0eefb] px-3 py-1.5">reading</span><span className="rounded-full bg-[#f0eefb] px-3 py-1.5">ideas</span></div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-[#77756f]">An illustrative example of a drop</p>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-20 bg-[#262529] px-5 py-20 text-white md:px-10 md:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2 lg:gap-24">
          <div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#bdb4f5]">A quieter kind of organising</p><h2 className="mt-5 max-w-[13ch] font-display text-4xl leading-[1.08] tracking-tight md:text-6xl">Write it down. <em className="font-normal text-[#c6bef7]">Come back to it.</em></h2><p className="mt-6 max-w-md text-base leading-7 text-white/70">Your thoughts don’t arrive neatly sorted. Your notes shouldn’t have to, either.</p></div>
          <div className="space-y-1">
            {[{title:"Drop what’s on your mind", body:"A sentence, a thought, an expense, or a bit about your day. Write naturally."},{title:"Let Mindrop help organise", body:"Your drops are categorised and enriched with helpful details so they’re easier to revisit."},{title:"Ask when you need it", body:"Search your saved drops and explore insights from the things you’ve logged."}].map((step) => <div key={step.title} className="border-b border-white/15 py-7 first:pt-0"><h3 className="font-display text-2xl">{step.title}</h3><p className="mt-2 max-w-md text-base leading-7 text-white/65">{step.body}</p></div>)}
          </div>
        </div>
      </section>

      <section id="moments" className="scroll-mt-20 px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto max-w-7xl"><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#8177c9]">Made for real life</p><div className="mt-4 flex flex-wrap items-end justify-between gap-6"><h2 className="max-w-[15ch] font-display text-4xl leading-[1.08] tracking-tight md:text-6xl">The little things are <em className="font-normal text-[#8177c9]">the big things.</em></h2><p className="max-w-sm text-base leading-7 text-[#6c6a65]">The fleeting thought. The coffee you loved. The day you don’t want to forget. There’s room for all of it.</p></div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">{moments.map((item) => <article key={item.label} className="flex min-h-[245px] flex-col rounded-[2rem] border border-black/[0.06] bg-white p-7"><span className="grid h-12 w-12 place-items-center rounded-2xl" style={{backgroundColor:item.color,color:item.ink}}><item.icon size={22}/></span><p className="mt-7 text-sm font-semibold text-[#797770]">{item.label}</p><p className="mt-2 font-display text-2xl leading-snug">{item.text}</p></article>)}</div>
        </div>
      </section>

      <section id="recall" className="scroll-mt-20 px-5 pb-20 md:px-10 md:pb-28"><div className="mx-auto grid max-w-7xl gap-10 rounded-[2.5rem] bg-[#e9e7f8] p-8 md:p-14 lg:grid-cols-2 lg:items-center"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#766db5]">A memory you can search</p><h2 className="mt-5 max-w-[14ch] font-display text-4xl leading-[1.08] md:text-5xl">For the “what was that again?” moments.</h2><p className="mt-5 max-w-md text-base leading-7 text-[#625e75]">Bring your questions back to the things you’ve saved, from reading to spending and the people you’ve met.</p></div><div className="rounded-3xl bg-white p-6 shadow-sm"><p className="flex items-center gap-3 rounded-2xl border border-[#e7e5ef] px-4 py-4 text-base text-[#73707b]"><Search size={19} /> What did I read recently?</p><p className="mt-5 text-sm font-semibold text-[#8177c9]">A place to look back</p><p className="mt-2 font-display text-2xl">Your memories, a little easier to find.</p></div></div></section>

      <section className="bg-[#dcd7f1] px-5 py-20 text-center md:px-10 md:py-28"><div className="mx-auto max-w-3xl"><Sparkles className="mx-auto text-[#766db5]" size={28}/><h2 className="mt-5 font-display text-4xl leading-tight md:text-6xl">Make space for what matters.</h2><p className="mx-auto mt-5 max-w-lg text-base leading-7 text-[#625e75]">Start collecting the everyday moments, ideas, and details that make up your life.</p><button onClick={start} className="mt-8 rounded-full bg-[#242326] px-8 py-4 font-semibold text-white transition hover:bg-brand">Get started with Mindrop</button><p className="mt-5 text-sm text-[#625e75]">Already have an account? <Link href="/login" className="font-semibold underline underline-offset-4">Sign in</Link></p></div></section>
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-[#77756f] md:px-10"><span className="font-display text-xl italic text-[#242326]">mindrop<span className="text-brand">.</span></span><span>A little space for everything on your mind.</span><Link href="/login" className="flex items-center gap-1 font-semibold text-[#45434a]">Sign in <ArrowUpRight size={14}/></Link></footer>
    </main>
  );
}
