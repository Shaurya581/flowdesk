import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Role } from "./domain";

export function configured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
export async function database() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (entries) => {
          try {
            entries.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {
            /* Server Components receive refreshed cookies from proxy.ts. */
          }
        },
      },
    },
  );
}
export const session = cache(async () => {
  if (!configured()) return null;
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data, error } = await db
    .from("profiles")
    .select("role,display_name")
    .eq("id", user.id)
    .single();
  if (error || !data || !["Creator", "Reviewer"].includes(data.role))
    throw new Error("Workspace profile unavailable");
  return {
    db,
    id: user.id,
    role: data.role as Role,
    name: String(data.display_name),
  };
});
