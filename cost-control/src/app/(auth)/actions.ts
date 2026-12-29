"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { isRole } from "@/lib/roles";
import { PROJECT_COOKIE } from "@/lib/project-cookie";

export type FormState = {
  error?: string;
  /** What was typed, given back after an error. Never the password. */
  values?: { fullName?: string; email?: string; role?: string };
  /** Signup worked and this address has to be confirmed first */
  confirm?: string;
};

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function logIn(_state: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", values: { email } };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: explain(error), values: { email } };
  redirect("/");
}

export async function signUp(_state: FormState, form: FormData): Promise<FormState> {
  const fullName = text(form, "fullName");
  const email = text(form, "email");
  const role = text(form, "role");
  const password = String(form.get("password") ?? "");
  const values = { fullName, email, role };

  if (!fullName || fullName.length > 120) return { error: "Enter your full name.", values };
  if (!email) return { error: "Enter your email.", values };
  if (password.length < 8) return { error: "Use a password of at least 8 characters.", values };
  if (!isRole(role)) return { error: "Choose your role.", values };

  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // The database makes the profile from these two (private.create_profile in schema.sql)
      data: { full_name: fullName, role },
      emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
    },
  });
  if (error) return { error: explain(error), values };
  if (!data.session) return { confirm: email };
  redirect("/");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(PROJECT_COOKIE);
  redirect("/login");
}

function explain(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "The email or password is not right.";
    case "email_not_confirmed":
      return "Confirm your email first: open the link we sent you.";
    case "user_already_exists":
    case "email_exists":
      return "This email already has an account. Log in instead.";
    case "weak_password":
      return "This password is too easy to guess. Use a longer one.";
    case "email_address_invalid":
    case "validation_failed":
      return "This email address does not look right.";
    case "email_address_not_authorized":
      return "The confirmation email could not be sent to this address. Ask your PM to check the email settings in Supabase.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes, then try again.";
    case "signup_disabled":
      return "New accounts are closed. Ask your PM to open one for you.";
    default:
      console.error("Supabase auth error", error.code, error.status, error.message);
      return "This did not work. Check your connection and try again.";
  }
}
