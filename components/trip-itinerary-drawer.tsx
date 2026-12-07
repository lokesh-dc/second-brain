"use client";

import { useState } from "react";
import { Map } from "lucide-react";
import FormModal from "@/components/form-modal";
import TripItineraryView from "@/components/trip-itinerary";
import TripPlanner from "@/components/trip-planner";
import type { Trip } from "@/types";

export default function TripItineraryDrawer({ trip }: { trip: Trip }) {
  const [open, setOpen] = useState(false);
  if (!trip.itinerary || !trip.planner_preferences) return <TripPlanner trip={trip} />;
  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-4 py-2.5 text-sm font-semibold text-brand"><Map size={16} />View itinerary</button>
    <FormModal open={open} title="Trip itinerary" onClose={() => setOpen(false)} footer={<div className="flex justify-end"><TripPlanner key={`${trip.id}-${trip.itinerary.researchedAt}`} trip={trip} /></div>}>
      {open && <TripItineraryView plan={trip.itinerary} preferences={trip.planner_preferences} />}
    </FormModal>
  </>;
}
