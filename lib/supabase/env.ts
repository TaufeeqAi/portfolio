import { z } from "zod";

const publicEnvSchema = z.object({
  url: z.url(),
  publishableKey: z.string().min(20),
});

export type SupabasePublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Browser-safe Supabase settings. The publishable key is designed to be public;
 * row-level security is what makes that safe (docs/security-model.md).
 * NEXT_PUBLIC_* variables must be referenced literally so Next.js can inline them.
 */
export function getSupabasePublicEnv(): SupabasePublicEnv {
  const parsed = publicEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are missing or invalid. See .env.example.",
    );
  }
  return parsed.data;
}
