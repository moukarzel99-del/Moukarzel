import type { ReactNode } from "react";

/** A page that has nothing to show yet, and why */
export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 max-w-prose text-muted">{children}</p>
    </>
  );
}

export function NoRole() {
  return (
    <Message title="Your account has no role yet">
      Ask a project manager to give you one. Until then you cannot see any project.
    </Message>
  );
}
