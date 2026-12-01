import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Awaiting approval",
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

export default async function PendingPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice embedded />;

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
  if (profile.role !== "lecturer" || profile.approved) redirect("/dashboard");

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
        Approval pending
      </p>
      <h1 className="mt-3 text-pretty font-display text-3xl font-bold tracking-tight">
        We have your lecturer request
      </h1>
      <p className="mt-3 break-words text-sm leading-6 text-ink/70">
        {profile.full_name ? `Thanks, ${profile.full_name}. ` : ""}
        The departmental head needs to approve the account before courses and
        sessions become available.
      </p>

      <div className="mt-7 border-y border-ink/15 py-5">
        <h2 className="text-sm font-semibold">What happens next</h2>
        <ol className="mt-3 space-y-2 text-sm leading-6 text-ink/70">
          <li>1. The departmental head checks your staff details.</li>
          <li>2. ChalkIn opens the lecturer dashboard after approval.</li>
        </ol>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90"
        >
          Check approval status
        </Link>
        <SignOutButton />
      </div>
    </div>
  );
}
