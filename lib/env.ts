/**
 * Public configuration. Only NEXT_PUBLIC_* values belong here: they are inlined into
 * browser bundles. Rooted never uses a Supabase service-role key.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  }
  return value;
}

export const env = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Rooted";
export const APP_TAGLINE = "Grow deeper in the Word, together.";
