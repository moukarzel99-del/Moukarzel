import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, string> = {
  confirmed: "Your email is confirmed. Log in to continue.",
  expired: "This link no longer works. Log in, or create your account again to get a new one.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <LoginForm>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
    </LoginForm>
  );
}

async function Notice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { notice } = await searchParams;
  const text = typeof notice === "string" ? NOTICES[notice] : undefined;
  if (!text) return null;
  return (
    <p role="status" className="mt-4 border-l-4 border-brand bg-tint px-3 py-2">
      {text}
    </p>
  );
}
