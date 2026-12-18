import { redirect } from "next/navigation";
import { session } from "./supabase";
import type { Role } from "./domain";
export async function workspaceUser() {
  const user = await session();
  if (!user) redirect("/login");
  return user;
}
export const views = {
  overview: "Overview",
  all: "My requests",
  Draft: "Drafts",
  Submitted: "Pending reviews",
  Approved: "Approved",
  Rejected: "Rejected",
  Cancelled: "Cancelled",
  history: "Review history",
};
export type View = keyof typeof views;
export function permittedViews(role: Role): View[] {
  return role === "Reviewer"
    ? ["overview", "Submitted", "Approved", "Rejected", "history"]
    : [
        "overview",
        "all",
        "Draft",
        "Submitted",
        "Approved",
        "Rejected",
        "Cancelled",
      ];
}
export function dateLabel(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(value))
    : "—";
}
export function waitingLabel(since: string | null) {
  if (!since) return "";
  const days = Math.floor((Date.now() - Date.parse(since)) / 86400000);
  return days < 1 ? "Today" : days === 1 ? "1 day" : days + " days";
}
export function shortId(id: string) {
  return id.slice(0, 8).toUpperCase();
}
