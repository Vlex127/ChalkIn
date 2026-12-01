import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminProfile = {
  id: string;
  role: string;
  approved: boolean;
  full_name: string | null;
};

export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("id, role, approved, full_name")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as AdminProfile | null;

  if (!profile) redirect("/login");
  if (profile.role !== "admin" || !profile.approved) redirect("/dashboard");

  return { supabase, user, profile };
}
