"use client";
import { usePathname, useSearchParams } from "next/navigation";
import type { Role } from "@/lib/domain";
import type { View } from "@/lib/workspace";
// Request pages remember the list they were opened from in the "from" parameter.
export function useCurrentView(role: Role): View | null {
  const path = usePathname(),
    params = useSearchParams();
  if (path === "/workspace") return (params.get("view") as View) || "overview";
  return (params.get("from") as View) || (role === "Creator" ? "all" : null);
}
