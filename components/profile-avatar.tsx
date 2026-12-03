"use client";
import { useState } from "react";
import type { AccountProfile } from "@/lib/supabase/profile";
export default function ProfileAvatar({ profile, large = false }: { profile: AccountProfile; large?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = profile.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/15 font-semibold text-brand ${large ? "h-24 w-24 text-3xl" : "h-9 w-9 text-xs"}`}>
    {profile.avatarUrl && profile.avatarUrl !== failedUrl ? (
      // Provider images use dynamic URLs and do not need an image proxy.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={profile.avatarUrl} alt={`${profile.name}'s profile photo`} referrerPolicy="no-referrer" onError={() => setFailedUrl(profile.avatarUrl)} className="h-full w-full object-cover" />
    ) : <span aria-label={`${profile.name}'s initials`}>{initials}</span>}
  </span>;
}
