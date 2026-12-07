export type ContactInput = { name: string; phone: string; instagram: string; notes: string; tripId: string };

export function validateContact(input: ContactInput): { error: string } | { value: { name: string; phone: string | null; instagram: string | null; notes: string; trip_id: string | null } } {
  if (!input || [input.name, input.phone, input.instagram, input.notes, input.tripId].some((value) => typeof value !== "string")) return { error: "Check the contact details." };
  const name = input.name.trim();
  const phone = input.phone.trim();
  const instagram = input.instagram.trim().replace(/^@/, "");
  const notes = input.notes.trim();
  if (!name || name.length > 120) return { error: "Enter a name of up to 120 characters." };
  if (!phone && !instagram) return { error: "Add a mobile number or Instagram handle." };
  if (phone && (phone.length > 80 || !/^[+\d\s().-]+$/.test(phone) || phone.replace(/\D/g, "").length < 5)) return { error: "Enter a valid mobile number, including country code if needed." };
  if (instagram && !/^[a-zA-Z0-9._]{1,30}$/.test(instagram)) return { error: "Enter an Instagram username, such as @loki, rather than a link." };
  if (notes.length > 2000) return { error: "Keep notes under 2,000 characters." };
  if (input.tripId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.tripId)) return { error: "Choose a valid trip." };
  return { value: { name, phone: phone || null, instagram: instagram || null, notes, trip_id: input.tripId || null } };
}
