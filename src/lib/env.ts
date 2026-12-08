import { z } from "zod";

// Validate server configuration at the point it is used, so missing secrets fail clearly.
const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  META_VERIFY_TOKEN: z.string().min(1),
  META_APP_SECRET: z.string().min(1),
  META_PAGE_ACCESS_TOKEN: z.string().min(1),
  META_GRAPH_API_VERSION: z.string().default("v22.0"),
  DEFAULT_PHONE_COUNTRY: z.string().length(2).default("IN"),
});

export function getServerEnv() {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    META_VERIFY_TOKEN: process.env.META_VERIFY_TOKEN,
    META_APP_SECRET: process.env.META_APP_SECRET,
    META_PAGE_ACCESS_TOKEN: process.env.META_PAGE_ACCESS_TOKEN,
    META_GRAPH_API_VERSION: process.env.META_GRAPH_API_VERSION,
    DEFAULT_PHONE_COUNTRY: process.env.DEFAULT_PHONE_COUNTRY ?? "IN",
  });
}