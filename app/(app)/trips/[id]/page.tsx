import { notFound } from "next/navigation";
import { getRequestContext } from "@/lib/supabase/request-context";
import TripsScreen from "@/components/trips-screen";
import type { Trip } from "@/types";

export const maxDuration = 120;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { supabase, user } = await getRequestContext();
  if (!user) notFound();
  const { data, error } = await supabase.from("trips").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("Couldn't load this trip.");
  if (!data) notFound();
  return <TripsScreen key={id} initialTrip={data as Trip} />;
}
