import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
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

export default async function DashboardPage() {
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
  if (profile.role === "student") redirect("/home");
  if (profile.role === "lecturer" && !profile.approved) redirect("/pending");

  if (profile.role === "admin") {
    const [{ count: totalUsers }, { count: pendingLecturers }] =
      await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("role", "lecturer")
          .eq("approved", false),
      ]);

    return (
      <div className="min-h-screen">
        <AppHeader />
        <main className="mx-auto max-w-3xl px-6 py-12">
          <p className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/45">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-lavender"
            />
            Admin
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
            Admin overview
          </h1>
          <p className="mt-2 leading-7 text-ink/65">
            Manage lecturer approvals and keep an eye on the roll-out.
          </p>

          <dl className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-ink/10 bg-white/60 p-6">
              <dt className="text-sm text-ink/55">Accounts</dt>
              <dd className="mt-1 font-display text-3xl font-bold">
                {totalUsers ?? 0}
              </dd>
            </div>
            <div className="rounded-3xl border border-ink/10 bg-white/60 p-6">
              <dt className="text-sm text-ink/55">Lecturers pending</dt>
              <dd className="mt-1 font-display text-3xl font-bold">
                {pendingLecturers ?? 0}
              </dd>
            </div>
          </dl>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <p className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/45">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-coral" />
          Lecturer
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
          Welcome{profile.full_name ? `, ${profile.full_name}` : ""}
        </h1>
        <p className="mt-2 leading-7 text-ink/65">
          Start a session, share the check-in code, and review attendance when
          phones sync.
        </p>

        <div className="mt-8 rounded-3xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-semibold">Courses</h2>
          <p className="mt-2 text-sm leading-6 text-ink/60">
            Create a course, add the class list, and open a session from there.
          </p>
          <Link
            href="/courses"
            className="mt-4 inline-block rounded-full bg-ink px-4 py-2 text-sm font-semibold text-chalk transition hover:bg-ink/90"
          >
            Open courses
          </Link>
        </div>
      </main>
    </div>
  );
}
