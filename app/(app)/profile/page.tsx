import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getAccountProfile } from "@/lib/supabase/profile";
import ProfileAvatar from "@/components/profile-avatar";
export default async function ProfilePage() {
  const profile = await getAccountProfile();
  return <main className="mx-auto px-5 pb-40 pt-8 md:px-8 2xl:max-w-[1440px]">
    <Link href="/home" className="flex w-fit items-center gap-1 text-sm text-ink-3"><ChevronLeft size={18} />Home</Link>
    <h1 className="mt-5 font-display text-4xl">your profile<span className="text-brand">.</span></h1>
    <section className="mt-6 flex max-w-xl flex-col items-center rounded-[28px] border border-line bg-white px-6 py-10 text-center">
      <ProfileAvatar profile={profile} large />
      <h2 className="mt-5 break-words text-2xl font-semibold text-ink">{profile.name}</h2>
      {profile.email && <p className="mt-2 break-all text-sm text-ink-3">{profile.email}</p>}
      <p className="mt-6 max-w-xs text-sm leading-relaxed text-ink-2">Your own space for the little things worth remembering.</p>
    </section>
  </main>;
}
