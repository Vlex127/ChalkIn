import type { Metadata } from "next";
import { LecturerSignupForm } from "@/components/auth/LecturerSignupForm";

export const metadata: Metadata = {
  title: "Lecturer sign up",
  description: "Create a ChalkIn lecturer account.",
  alternates: {
    canonical: "/signup/lecturer",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function LecturerSignupPage() {
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink/65">
        Lecturer account
      </p>
      <h1 className="mt-3 text-pretty font-display text-3xl font-bold tracking-tight text-ink">
        Request lecturer access
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink/70">
        Create an account with your staff number. The departmental head reviews
        every lecturer request.
      </p>
      <LecturerSignupForm />
    </>
  );
}
