import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to ChalkIn.",
  alternates: {
    canonical: "/login",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ check?: string }>;
}) {
  const { check } = await searchParams;

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink/65">
        Account access
      </p>
      <h1 className="mt-3 text-pretty font-display text-3xl font-bold tracking-tight text-ink">
        Welcome back
      </h1>
      <p className="mt-3 text-sm leading-6 text-ink/70">
        Log in with the email and password attached to your ChalkIn account.
      </p>
      <LoginForm
        notice={
          check === "email"
            ? "Check your email to confirm your account, then log in."
            : undefined
        }
      />
    </>
  );
}
