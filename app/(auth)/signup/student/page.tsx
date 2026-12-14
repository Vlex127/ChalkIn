import type { Metadata } from "next";
import { StudentSignupForm } from "@/components/auth/StudentSignupForm";

export const metadata: Metadata = {
  title: "Student sign up",
  description: "Create a ChalkIn student account.",
  alternates: {
    canonical: "/signup/student",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function StudentSignupPage() {
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink/65">
        Student account
      </p>
      <h1 className="mt-3 text-pretty font-display text-3xl font-bold tracking-tight text-ink">
        Create your student account
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink/70">
        Use the email and matric number your institution can recognise.
      </p>
      <StudentSignupForm />
    </>
  );
}
