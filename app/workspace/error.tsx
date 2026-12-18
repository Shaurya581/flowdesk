"use client";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { State } from "@/components/state";
export default function WorkspaceError({ retry }: { retry: () => void }) {
  return (
    <State
      page
      icon={TriangleAlert}
      title="We couldn’t load this page"
      text="Nothing was lost. Check your connection and try again."
    >
      <button className="btn primary" onClick={() => retry()}>
        <RotateCcw size={16} aria-hidden />
        Try again
      </button>
    </State>
  );
}
