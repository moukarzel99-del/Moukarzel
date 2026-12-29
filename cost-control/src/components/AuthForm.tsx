"use client";

import { useActionState, useId, type ReactNode } from "react";
import Link from "next/link";
import { logIn, signUp, type FormState } from "@/app/(auth)/actions";
import { ROLES } from "@/lib/roles";

const NOTHING_YET: FormState = {};

export function LoginForm({ children }: { children?: ReactNode }) {
  const [state, action, pending] = useActionState(logIn, NOTHING_YET);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Log in</h1>
      {children}
      <form action={action} className="mt-8 grid gap-5">
        <Problem text={state.error} />
        <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
        <Submit pending={pending} busy="Logging in…">
          Log in
        </Submit>
      </form>
      <p className="mt-6 text-muted">
        New to the team? <TextLink href="/signup">Create an account</TextLink>
      </p>
    </>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signUp, NOTHING_YET);

  if (state.confirm) {
    return (
      <div role="status">
        <h1 className="text-3xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-4">
          We sent a link to <strong className="font-semibold break-words">{state.confirm}</strong>. Open it to confirm your
          address and log in.
        </p>
        <p className="mt-4 text-muted">
          Nothing after a few minutes? Look in the spam folder. If you already had an account with this email, no new one was
          made: <TextLink href="/login">log in</TextLink> with it.
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Create an account</h1>
      <form action={action} className="mt-8 grid gap-5">
        <Problem text={state.error} />
        <Field label="Full name" name="fullName" autoComplete="name" maxLength={120} defaultValue={state.values?.fullName} />
        <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />
        <fieldset>
          <legend className="font-medium">Your role</legend>
          {/* The key brings the choice back after an error: React empties the form when an action ends */}
          <div key={state.values?.role} className="mt-2 divide-y divide-line border border-line-strong bg-surface">
            {ROLES.map((role) => (
              <label key={role.value} className="flex cursor-pointer gap-3 p-3 hover:bg-paper has-checked:bg-tint">
                <input
                  type="radio"
                  name="role"
                  value={role.value}
                  required
                  defaultChecked={state.values?.role === role.value}
                  className="mt-1 size-4 shrink-0 accent-brand"
                />
                <span>
                  <span className="font-medium">
                    {role.name}
                    {role.name !== role.value && <span className="text-muted"> ({role.value})</span>}
                  </span>
                  <span className="block text-sm text-muted">{role.can}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Submit pending={pending} busy="Creating your account…">
          Create account
        </Submit>
      </form>
      <p className="mt-6 text-muted">
        Already have an account? <TextLink href="/login">Log in</TextLink>
      </p>
    </>
  );
}

function Field({ label, name, hint, type = "text", ...rest }: { label: string; name: string; hint?: string } & React.ComponentProps<"input">) {
  const id = useId(); // Next.js keeps the other form hidden in the document, so a plain id could be there twice
  const hintId = hint ? `${id}hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required
        aria-describedby={hintId}
        className="mt-1.5 block h-11 w-full border border-line-strong bg-surface px-3"
        {...rest}
      />
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function Submit({ pending, busy, children }: { pending: boolean; busy: string; children: ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="h-11 bg-brand px-5 font-medium text-white hover:bg-brand-dark disabled:opacity-60">
      {pending ? busy : children}
    </button>
  );
}

function Problem({ text }: { text?: string }) {
  return (
    <p role="alert" className="border-l-4 border-danger bg-danger-tint px-3 py-2 empty:hidden">
      {text}
    </p>
  );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-brand underline underline-offset-4 hover:text-brand-dark">
      {children}
    </Link>
  );
}
