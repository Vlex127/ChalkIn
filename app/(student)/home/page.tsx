import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Home",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Profile = {
  role: string;
  full_name: string | null;
};

export default async function StudentHomePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role !== "student") redirect("/dashboard");

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-2xl px-6 py-12">
        <p className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/45">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-coral" />
          Student
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
          Welcome{profile.full_name ? `, ${profile.full_name}` : ""}
        </h1>
        <p className="mt-2 leading-7 text-ink/65">
          When a lecturer starts a session, enter the check-in code here. It
          works without data and syncs when you are back online.
        </p>

        <div className="mt-8 rounded-3xl border border-dashed border-ink/20 bg-white/60 p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink text-lg font-bold text-chalk">
            C
          </span>
          <h2 className="mt-4 font-semibold">No active session</h2>
          <p className="mt-2 text-sm leading-6 text-ink/60">
            Check-in will appear here once a lecturer opens a session for your
            course.
          </p>
        </div>
      </main>
    </div>
  );
}
