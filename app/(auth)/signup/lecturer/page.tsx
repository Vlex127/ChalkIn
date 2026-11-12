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
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        Lecturer sign up
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink/65">
        Create an account with your staff number. An admin will approve it
        before courses go live.
      </p>
      <LecturerSignupForm />
    </>
  );
}
