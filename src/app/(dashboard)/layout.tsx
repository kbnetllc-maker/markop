export const dynamic = "force-dynamic"

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { getWorkspace } from "@/lib/workspace";
import TrialBanner from "@/components/TrialBanner";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch workspace to check trial status — used for the expiry banner.
  const workspace = await getWorkspace(supabase, user.id);

  // Calculate days left on trial (only show banner for trial plan)
  let trialDaysLeft: number | null = null;
  if (workspace?.plan === "trial" && workspace.trial_expires_at) {
    const msLeft = new Date(workspace.trial_expires_at).getTime() - Date.now();
    const days = Math.ceil(msLeft / 86_400_000);
    if (days <= 3) trialDaysLeft = days;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {trialDaysLeft !== null && <TrialBanner daysLeft={trialDaysLeft} />}
        <main style={{ flex: 1, overflowY: "auto" }}>{children}</main>
      </div>
    </div>
  );
}