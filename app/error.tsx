"use client";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { State } from "@/components/state";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="standalone">
      <State
        page
        icon={TriangleAlert}
        title="FlowDesk is unavailable"
        text="We couldn’t reach the workspace. Check your connection and try again."
      >
        <button className="btn primary" onClick={() => retry()}>
          <RotateCcw size={16} aria-hidden />
          Try again
        </button>
      </State>
    </main>
  );
}
