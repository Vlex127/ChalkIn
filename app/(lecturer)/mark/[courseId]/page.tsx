import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SessionControl } from "@/components/lecturer/SessionControl";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Live session",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Profile = {
  role: string;
  approved: boolean;
};

type Course = {
  id: string;
  code: string;
  title: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MarkPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { courseId } = await params;
  if (!UUID.test(courseId)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = profileData as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role !== "lecturer") redirect("/dashboard");
  if (!profile.approved) redirect("/pending");

  const { data: courseData } = await supabase
    .from("courses")
    .select("id, code, title")
    .eq("id", courseId)
    .maybeSingle();
  const course = courseData as Course | null;
  if (!course) notFound();

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Lecturer" />
      <main
        id="main-content"
        className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header>
          <Link
            href={`/courses/${course.id}`}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink/70 underline decoration-coral decoration-2 underline-offset-4 transition-colors hover:text-ink"
          >
            Back to {course.code}
          </Link>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Live session
          </p>
          <h1 className="mt-3 break-words text-pretty font-display text-4xl font-bold tracking-tight">
            {course.code}
          </h1>
        </header>

        <SessionControl
          userId={user.id}
          courseId={course.id}
          courseCode={course.code}
          courseTitle={course.title}
        />
      </main>
    </div>
  );
}
