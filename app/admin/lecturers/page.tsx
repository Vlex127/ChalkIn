import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { DeviceRebindForm } from "@/components/admin/DeviceRebindForm";
import { LecturerApprovalForm } from "@/components/admin/LecturerApprovalForm";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import type { LecturerProfile } from "@/lib/attendance";
import { requireAdmin } from "@/lib/admin/guard";
import { isSupabaseConfigured } from "@/lib/supabase/configured";

export const metadata: Metadata = {
  title: "Lecturer access",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeZone: "Africa/Lagos",
});

export default async function AdminLecturersPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, staff_no, approved, created_at")
    .eq("role", "lecturer")
    .order("created_at", { ascending: false });
  const lecturers = (data ?? []) as LecturerProfile[];
  const pending = lecturers.filter((lecturer) => !lecturer.approved);
  const approved = lecturers.filter((lecturer) => lecturer.approved);

  const { data: rebindDevices } = await supabase
    .from("devices")
    .select("user_id, rebind_requested_at")
    .is("revoked_at", null)
    .not("rebind_requested_at", "is", null);

  type RebindRequest = {
    user_id: string;
    rebind_requested_at: string;
    full_name: string | null;
    matric_no: string | null;
  };
  const rebindIds = (rebindDevices ?? []).map((d) => d.user_id as string);
  const rebindProfiles = new Map<
    string,
    { full_name: string | null; matric_no: string | null }
  >();
  if (rebindIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, matric_no")
      .in("id", rebindIds);
    for (const p of (profiles ?? []) as {
      id: string;
      full_name: string | null;
      matric_no: string | null;
    }[]) {
      rebindProfiles.set(p.id, p);
    }
  }
  const rebinds = ((rebindDevices ?? []) as {
    user_id: string;
    rebind_requested_at: string;
  }[])
    .map(
      (d): RebindRequest => ({
        ...d,
        ...(rebindProfiles.get(d.user_id) ?? {
          full_name: null,
          matric_no: null,
        }),
      }),
    )
    .sort(
      (a, b) =>
        new Date(a.rebind_requested_at).getTime() -
        new Date(b.rebind_requested_at).getTime(),
    );

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Departmental head" />
      <main
        id="main-content"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header className="max-w-3xl">
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-ink/65 underline decoration-coral decoration-2 underline-offset-4 hover:text-ink"
          >
            Back to overview
          </Link>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Access control
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
            Lecturer access
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            Lecturer accounts start inactive. Approve a lecturer to let them
            create courses, upload class lists, and open attendance sessions.
          </p>
        </header>

        {error ? (
          <div
            role="alert"
            className="mt-8 border-l-4 border-red-500 bg-red-50 px-5 py-4 text-sm leading-6 text-red-800"
          >
            Lecturer accounts could not be loaded. Refresh the page or try again.
          </div>
        ) : (
          <>
            <section className="mt-10" aria-labelledby="pending-heading">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2
                  id="pending-heading"
                  className="font-display text-2xl font-bold"
                >
                  Waiting for approval
                </h2>
                <span className="rounded-full border border-ink/20 px-3 py-1 text-xs font-bold tabular-nums text-ink/65">
                  {pending.length}
                </span>
              </div>

              {pending.length === 0 ? (
                <p className="mt-4 border-2 border-dashed border-ink/25 px-5 py-6 text-sm text-ink/65">
                  No lecturer requests are waiting.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
                  {pending.map((lecturer) => (
                    <li
                      key={lecturer.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {lecturer.full_name || "Unnamed lecturer"}
                        </p>
                        <p className="mt-1 text-sm text-ink/65">
                          {lecturer.staff_no
                            ? `Staff ${lecturer.staff_no}`
                            : "No staff number"}
                          {" · "}
                          Requested{" "}
                          {dateFormat.format(new Date(lecturer.created_at))}
                        </p>
                      </div>
                      <LecturerApprovalForm
                        lecturerId={lecturer.id}
                        approved={false}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {rebinds.length > 0 ? (
              <section className="mt-12" aria-labelledby="rebind-heading">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2
                    id="rebind-heading"
                    className="font-display text-2xl font-bold"
                  >
                    Phone rebind requests
                  </h2>
                  <span className="rounded-full border border-ink/20 px-3 py-1 text-xs font-bold tabular-nums text-ink/65">
                    {rebinds.length}
                  </span>
                </div>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/70">
                  Students who lost or replaced their phone ask for a new
                  registration here. Approving resets their current device so
                  they can register the new phone at /bind.
                </p>
                <ul className="mt-4 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
                  {rebinds.map((request) => (
                    <li
                      key={request.user_id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {request.full_name || "Unnamed student"}
                        </p>
                        <p className="mt-1 text-sm text-ink/65">
                          {request.matric_no
                            ? `Matric ${request.matric_no}`
                            : "No matric number"}
                          {" · "}
                          Requested{" "}
                          {dateFormat.format(
                            new Date(request.rebind_requested_at),
                          )}
                        </p>
                      </div>
                      <DeviceRebindForm studentId={request.user_id} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="mt-12" aria-labelledby="approved-heading">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2
                  id="approved-heading"
                  className="font-display text-2xl font-bold"
                >
                  Approved lecturers
                </h2>
                <span className="rounded-full border border-ink/20 px-3 py-1 text-xs font-bold tabular-nums text-ink/65">
                  {approved.length}
                </span>
              </div>

              {approved.length === 0 ? (
                <p className="mt-4 border-2 border-dashed border-ink/25 px-5 py-6 text-sm text-ink/65">
                  No lecturer has been approved yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
                  {approved.map((lecturer) => (
                    <li
                      key={lecturer.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {lecturer.full_name || "Unnamed lecturer"}
                        </p>
                        <p className="mt-1 text-sm text-ink/65">
                          {lecturer.staff_no
                            ? `Staff ${lecturer.staff_no}`
                            : "No staff number"}
                          {" · "}
                          Joined{" "}
                          {dateFormat.format(new Date(lecturer.created_at))}
                        </p>
                      </div>
                      <LecturerApprovalForm
                        lecturerId={lecturer.id}
                        approved
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
