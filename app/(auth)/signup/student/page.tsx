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
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        Student sign up
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink/65">
        Create an account with your school email and matric number.
      </p>
      <StudentSignupForm />
    </>
  );
}
