import "server-only";
import { getVerifiedIdentity } from "@/lib/supabase/identity";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// React cache is scoped to a server render/request, never shared between users.
export const getRequestContext = cache(async () => {
  const supabase = await createClient();
  const user = await getVerifiedIdentity(supabase);
  return { supabase, user };
});
