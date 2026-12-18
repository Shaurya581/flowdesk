"use client";
import { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import {
  LayoutDashboard,
  Files,
  FilePenLine,
  Inbox,
  CircleCheck,
  CircleX,
  Archive,
  History,
  LogOut,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { Brand } from "./brand";
import { useCurrentView } from "./current-view";
import { signOut } from "@/app/login/actions";
import type { View } from "@/lib/workspace";
import type { Role } from "@/lib/domain";
const icons = {
  overview: LayoutDashboard,
  all: Files,
  Draft: FilePenLine,
  Submitted: Inbox,
  Approved: CircleCheck,
  Rejected: CircleX,
  Cancelled: Archive,
  history: History,
};
function Pending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={"spinner" + (pending ? " on" : "")} />;
}
export function Sidebar({
  role,
  name,
  items,
}: {
  role: Role;
  name: string;
  items: { key: View; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const current = useCurrentView(role);
  const main: View[] =
    role === "Reviewer" ? ["overview", "Submitted"] : ["overview", "all"];
  const groups = [
    { title: "Workspace", items: items.filter((i) => main.includes(i.key)) },
    {
      title: role === "Reviewer" ? "Your decisions" : "By status",
      items: items.filter((i) => !main.includes(i.key)),
    },
  ];
  return (
    <aside
      className="sidebar"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="brand-row">
        <Link href="/workspace" aria-label="FlowDesk overview">
          <Brand />
        </Link>
        {role === "Creator" && (
          <Link
            className="quick-create"
            href="/workspace/new"
            aria-label="New request"
            title="New request"
          >
            <Plus size={16} aria-hidden />
          </Link>
        )}
        <button
          className="mobile-toggle"
          aria-expanded={open}
          aria-controls="side-content"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close navigation" : "Open navigation"}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <div id="side-content" className={"side-content" + (open ? " open" : "")}>
        <nav aria-label="Workspace navigation">
          {groups.map((group) => (
            <div className="nav-group" key={group.title}>
              <p>{group.title}</p>
              {group.items.map(({ key, label }) => {
                const Icon = icons[key];
                return (
                  <Link
                    href={
                      key === "overview"
                        ? "/workspace"
                        : "/workspace?view=" + key
                    }
                    key={key}
                    aria-current={current === key ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon size={16} strokeWidth={1.8} aria-hidden />
                    {label}
                    <Pending />
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="account">
          <span className="avatar" aria-hidden>
            {name.trim().slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{name}</strong>
            <small>{role}</small>
          </div>
          <form action={signOut}>
            <button className="icon" aria-label="Sign out" title="Sign out">
              <LogOut size={16} aria-hidden />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
