import { getVerifiedIdentity } from "@/lib/supabase/identity";
import { hasRecentSetupCheck, rememberCompletedSetup } from "@/lib/supabase/setup-cache";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const APP_PATHS = ["/home", "/search", "/insights", "/categories", "/entities", "/ideas", "/profile"];

export async function proxy(request: NextRequest) {
  // The callback must exchange its OAuth code before any session work.
  if (request.nextUrl.pathname === "/auth/callback") return NextResponse.next({ request });
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const path = request.nextUrl.pathname;
  const user = await getVerifiedIdentity(supabase);
  const redirect = (pathname: string) => {
    const result = NextResponse.redirect(new URL(pathname, request.url));
    // A refresh may have rotated the session before this redirect.
    response.cookies.getAll().forEach((cookie) => result.cookies.set(cookie));
    return result;
  };

  // ---- Signed out ----
  if (!user) {
    if (APP_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
      return redirect("/login");
    }
    if (path === "/setup") {
      return redirect("/login");
    }
    return response;
  }

  // ---- Signed in: check setup completion ----
  let setupComplete = true;
  if (!hasRecentSetupCheck(user.id)) {
    try {
      const { data, error } = await supabase
        .from("user_profiles")
        .select("setup_complete")
        .eq("id", user.id)
        .single();
      if (error) {
        console.error("[proxy] user_profiles read failed:", error);
      } else {
        setupComplete = data?.setup_complete ?? false;
        // Incomplete setup is never cached, so completion takes effect immediately.
        if (setupComplete) rememberCompletedSetup(user.id);
      }
    } catch (err) {
      console.error("[proxy] unexpected user_profiles error:", err);
    }

  }

  if (!setupComplete) {
    if (path !== "/setup") {
      return redirect("/setup");
    }
    return response;
  }

  // ---- Fully set up: keep them in the app ----
  if (
    path === "/" ||
    path === "/login" ||
    path === "/setup"
  ) {
    return redirect("/home");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
