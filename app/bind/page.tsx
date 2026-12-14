import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { BindPhone } from "@/components/device/BindPhone";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Register this phone",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Profile = {
  role: string;
  full_name: string | null;
  approved: boolean;
};

export default async function BindPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("role, full_name, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role === "admin") redirect("/dashboard");
  if (profile.role !== "student" && profile.role !== "lecturer") {
    redirect("/dashboard");
  }
  if (profile.role === "lecturer" && !profile.approved) redirect("/pending");

  const role = profile.role;
  const homeHref = role === "student" ? "/home" : "/courses";

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader
        homeHref={homeHref}
        homeLabel="ChalkIn"
        section={role === "student" ? "Student" : "Lecturer"}
      />
      <main
        id="main-content"
        className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            One-time setup
          </p>
          <h1 className="mt-3 text-pretty font-display text-4xl font-bold tracking-tight">
            Register this phone
          </h1>
          <p className="mt-4 leading-7 text-ink/70">
            ChalkIn ties check-ins and sessions to this phone, not just your
            password. Do this once while you have internet.
          </p>
        </header>

        <BindPhone
          userId={user.id}
          role={role}
          fullName={profile.full_name}
        />
      </main>
    </div>
  );
}
