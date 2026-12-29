// Read by name, so Next.js can put the values into the browser code at build time.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function supabaseEnv(): { url: string; key: string } {
  if (!url || !key) {
    throw new Error(
      "Supabase is not connected. Copy .env.example to .env.local, fill in the project URL and the publishable key, then restart the app.",
    );
  }
  return { url, key };
}
