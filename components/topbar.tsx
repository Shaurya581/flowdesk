"use client";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useCurrentView } from "./current-view";
import type { Role } from "@/lib/domain";
import type { View } from "@/lib/workspace";
export function Topbar({
  role,
  items,
}: {
  role: Role;
  items: { key: View; label: string }[];
}) {
  const path = usePathname(),
    view = useCurrentView(role);
  const trail = [
    "Prewise Digital",
    items.find((item) => item.key === view)?.label,
    path === "/workspace/new"
      ? "Create request"
      : path !== "/workspace"
        ? "Request details"
        : undefined,
  ].filter((part): part is string => Boolean(part));
  return (
    <header className="top">
      <ol className="trail" aria-label="Current location">
        {trail.map((part, i) => (
          <li key={part}>
            {i > 0 && <ChevronRight size={14} aria-hidden />}
            <span>{part}</span>
          </li>
        ))}
      </ol>
      <span className="role-label">{role} access</span>
    </header>
  );
}
