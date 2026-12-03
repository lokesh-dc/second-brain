import { getAccountProfile } from "@/lib/supabase/profile";
import DesktopSidebar from "@/components/desktop-sidebar";
import TabDock from "@/components/tab-dock";
import { SearchThreadProvider } from "@/components/search-thread-provider";
import { CaptureFab, CaptureProvider } from "@/components/capture";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const profile = await getAccountProfile();
  return (
    <CaptureProvider>
      <SearchThreadProvider>
        <div className="min-h-dvh bg-paper">
          <DesktopSidebar profile={profile} />
          <div className="md:ml-[var(--sidebar-w)]">{children}</div>
          <TabDock />
          <CaptureFab />
        </div>
      </SearchThreadProvider>
    </CaptureProvider>
  );
}
