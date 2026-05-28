import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getWorkspace } from "@/lib/workspace";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const workspace = await getWorkspace(supabase, user.id);
  if (!workspace) redirect("/onboarding");

  return <SettingsClient workspace={workspace} userEmail={user.email ?? ""} />;
}