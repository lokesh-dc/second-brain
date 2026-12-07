import { useId } from "react";

const rupees = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

export default function TripBudgetChart({ spent, budget }: { spent: number; budget: number | null }) {
  const titleId = useId();
  const hasBudget = budget !== null && budget > 0;
  const percentage = hasBudget ? spent / budget * 100 : null;
  const over = budget !== null && spent > budget;
  const remaining = budget === null ? null : Math.max(0, budget - spent);
  const progress = hasBudget ? Math.max(0, Math.min(1, spent / budget)) : over ? 1 : 0;
  const circumference = 2 * Math.PI * 66;
  const accent = over ? "#dc2626" : "var(--color-brand, #7c3aed)";

  return <figure className="flex flex-col items-center gap-5 rounded-2xl bg-paper/70 p-5 sm:flex-row sm:gap-7" aria-labelledby={titleId}>
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" role="img" aria-label={budget === null ? "No budget set" : `${rupees(spent)} spent of ${rupees(budget)} budget${over ? `, ${rupees(spent - budget)} over budget` : ""}`}>
        <circle cx="80" cy="80" r="66" fill="none" stroke="currentColor" strokeWidth="12" className="text-brand/10" />
        <circle cx="80" cy="80" r="66" fill="none" stroke={accent} strokeWidth="12" strokeLinecap={progress > 0 && progress < 1 ? "round" : "butt"} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} className="transition-[stroke-dashoffset,stroke] duration-500 ease-out motion-reduce:transition-none" />
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center"><span className={`text-2xl font-semibold tabular-nums ${over ? "text-red-600" : "text-ink"}`}>{percentage !== null ? `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(percentage)}%` : budget === 0 ? "₹0" : "—"}</span><span className="mt-1 text-xs text-ink-3">{percentage !== null ? "of budget used" : budget === 0 ? "budget" : "no budget set"}</span></div>
    </div>
    <figcaption className="w-full min-w-0 space-y-3"><h3 id={titleId} className="text-sm font-semibold text-ink">Trip budget · INR</h3><div className="flex items-center justify-between gap-4 text-sm"><span className="flex items-center gap-2 text-ink-2"><span className={`h-2 w-2 rounded-full ${over ? "bg-red-600" : "bg-brand"}`} />Spent</span><span className="font-semibold tabular-nums">{rupees(spent)}</span></div>{budget !== null ? <><div className="flex items-center justify-between gap-4 text-sm"><span className="text-ink-2">Budget</span><span className="font-semibold tabular-nums">{rupees(budget)}</span></div><div className={`flex items-center justify-between gap-4 border-t border-line pt-3 text-sm ${over ? "text-red-600" : "text-ink-2"}`}><span>{over ? "Over budget" : "Remaining"}</span><span className="font-semibold tabular-nums">{rupees(over ? spent - budget : remaining!)}</span></div></> : <p className="text-xs leading-relaxed text-ink-3">Expenses are tracked. A budget wasn’t set for this trip.</p>}</figcaption>
  </figure>;
}
