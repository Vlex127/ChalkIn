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
    <div className="min-h-dvh bg-chalk">
      <AppHeader
        homeHref="/home"
        homeLabel="ChalkIn student home"
        section="Student"
      />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Student home
          </p>
          <h1 className="mt-3 break-words text-pretty font-display text-4xl font-bold tracking-tight">
            Welcome{profile.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            This is where you will enter a class code, keep the local receipt,
            and see when the record reaches the server.
          </p>
        </header>

        <section className="mt-10 border-2 border-ink bg-paper">
          <div className="border-b border-ink/20 px-5 py-4 sm:px-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/65">
              Current status
            </p>
          </div>
          <div className="grid gap-8 px-5 py-7 sm:px-7 lg:grid-cols-[1fr_0.9fr] lg:gap-12">
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden="true" className="h-2.5 w-2.5 bg-coral" />
                No check-in open
              </span>
              <h2 className="mt-4 text-pretty font-display text-2xl font-bold">
                The student check-in screen is the next pilot milestone.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-ink/70">
                Account access is live. Course selection, code entry, and sync
                receipts are still being connected to the offline queue.
              </p>
            </div>

            <ol className="border-t border-ink/20 lg:border-l lg:border-t-0 lg:pl-8">
              {[
                "Choose the course",
                "Enter the 6-digit code",
                "Keep the receipt until sync",
              ].map((step, index) => (
                <li
                  key={step}
                  className="grid grid-cols-[2rem_1fr] gap-3 border-b border-ink/15 py-3 last:border-b-0"
                >
                  <span className="font-mono text-xs font-bold tabular-nums text-coralDeep">
                    0{index + 1}
                  </span>
                  <span className="text-sm font-semibold">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </div>
  );
}
