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
    const [accounts, pendingLecturers] = await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "lecturer")
        .eq("approved", false),
    ]);
    const metricsUnavailable = accounts.error || pendingLecturers.error;

    return (
      <div className="min-h-dvh bg-chalk">
        <AppHeader section="Admin" />
        <main id="main-content" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <header className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
              Workspace overview
            </p>
            <h1 className="mt-3 text-pretty font-display text-4xl font-bold tracking-tight">
              Admin overview
            </h1>
            <p className="mt-4 max-w-2xl leading-7 text-ink/70">
              Review account activity and track lecturer access requests as the
              pilot grows.
            </p>
          </header>

          {metricsUnavailable ? (
            <div
              role="alert"
              className="mt-10 border-l-4 border-red-500 bg-red-50 px-5 py-4 text-sm leading-6 text-red-800"
            >
              Account totals could not be loaded. Refresh the page or try again
              in a few minutes.
            </div>
          ) : (
            <dl className="mt-10 grid border-y-2 border-ink bg-paper sm:grid-cols-2 sm:divide-x sm:divide-ink/20">
              <div className="p-6 sm:p-8">
                <dt className="text-sm font-semibold text-ink/65">Accounts</dt>
                <dd className="mt-3 font-display text-5xl font-black tabular-nums">
                  {accounts.count ?? 0}
                </dd>
              </div>
              <div className="border-t border-ink/20 p-6 sm:border-t-0 sm:p-8">
                <dt className="text-sm font-semibold text-ink/65">
                  Lecturer requests
                </dt>
                <dd className="mt-3 font-display text-5xl font-black tabular-nums">
                  {pendingLecturers.count ?? 0}
                </dd>
              </div>
            </dl>
          )}

          <section className="mt-10 max-w-3xl border-l-4 border-lavender bg-paper px-5 py-4">
            <h2 className="font-semibold">Current admin scope</h2>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              These totals are read-only in the current build. Lecturer approval
              controls are part of the next pilot milestone.
            </p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Lecturer" />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Lecturer workspace
          </p>
          <h1 className="mt-3 break-words text-pretty font-display text-4xl font-bold tracking-tight">
            Welcome{profile.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            Courses, class lists, sessions, and attendance records stay in one
            focused workspace.
          </p>
        </header>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <section className="border-t-2 border-ink pt-6">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-coralDeep">
              Course workspace
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold">Your courses</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink/70">
              Create a course, upload your class list, and open it to review
              attendance as records sync.
            </p>
            <Link
              href="/courses"
              className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-ink px-5 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Open courses
            </Link>
          </section>

          <aside className="border-l-4 border-coral bg-paper px-5 py-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/65">
              Pilot status
            </p>
            <h2 className="mt-3 font-semibold">Course setup live</h2>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              Course creation and roster upload are live. Student check-in and
              session capture are the next milestone.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
