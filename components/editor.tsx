"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  draftSchema,
  categories,
  priorities,
  type Draft,
  type RequestRecord,
} from "@/lib/domain";
import { ChevronDown, TextSelect, Save } from "lucide-react";
import { Notice } from "./notice";
import { PriorityLabel } from "./status";
import { useToast } from "./toast";
const hints: Record<keyof Draft, string> = {
  title: "Enter a title of 3 to 120 characters.",
  description: "Enter a description of 10 to 2,000 characters.",
  category: "Choose a category.",
  priority: "Choose a priority.",
};
type Errors = Partial<Record<keyof Draft, string>>;
export function Editor({
  record,
  returnTo,
}: {
  record?: RequestRecord;
  returnTo: string;
}) {
  const router = useRouter(),
    toast = useToast(),
    form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Draft>(
    record
      ? {
          title: record.title,
          description: record.description,
          category: record.category,
          priority: record.priority,
        }
      : { title: "", description: "", category: "Other", priority: "Medium" },
  );
  const [source, setSource] = useState(""),
    [assist, setAssist] = useState(false),
    [busy, setBusy] = useState(""),
    [errors, setErrors] = useState<Errors>({}),
    [suggestion, setSuggestion] = useState<{ ok: boolean; text: string }>(),
    [failure, setFailure] = useState("");
  function field<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setFailure("");
  }
  async function send(extract: boolean) {
    setFailure("");
    setSuggestion(undefined);
    if (!extract) {
      const check = draftSchema.safeParse(draft);
      if (!check.success) {
        const next: Errors = {};
        for (const issue of check.error.issues) {
          const key = issue.path[0] as keyof Draft;
          next[key] = hints[key];
        }
        setErrors(next);
        form.current
          ?.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)
          ?.focus();
        return;
      }
    }
    setBusy(extract ? "extract" : "save");
    try {
      const url = extract
        ? "/api/ai/extract"
        : "/api/requests" + (record ? "/" + record.id : "");
      const res = await fetch(url, {
        method: record && !extract ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(extract ? { description: source } : draft),
      });
      const result = await res.json();
      if (!result.success) throw Error(result.error.message);
      if (extract) {
        setDraft(draftSchema.parse(result.data));
        setErrors({});
        setSuggestion({
          ok: true,
          text: "Fields filled in below. Review them, then save your draft.",
        });
      } else {
        toast(record ? "Changes saved" : "Draft saved");
        router.push(
          record ? returnTo : `/workspace/${result.data.id}?from=Draft`,
        );
        router.refresh();
      }
    } catch (error) {
      const text =
        error instanceof Error ? error.message : "Could not save changes.";
      if (extract) setSuggestion({ ok: false, text });
      else setFailure(text);
    } finally {
      setBusy("");
    }
  }
  const problem = (key: keyof Draft) =>
    errors[key] && (
      <span className="field-error" id={key + "-error"}>
        {errors[key]}
      </span>
    );
  const invalid = (key: keyof Draft) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? key + "-error" : undefined,
  });
  return (
    <form
      ref={form}
      className="panel form-card"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void send(false);
      }}
    >
      <fieldset disabled={!!busy} className="stack">
        {!record && (
          <div className="assist">
            <button
              className="assist-toggle"
              type="button"
              aria-expanded={assist}
              onClick={() => setAssist(!assist)}
            >
              <TextSelect size={19} aria-hidden />
              <span>
                <strong>Fill from description</strong>
                <small>
                  Describe what you need and we’ll suggest the fields. Optional.
                </small>
              </span>
              <ChevronDown size={18} className="chevron" aria-hidden />
            </button>
            {assist && (
              <div className="assist-body">
                <label>
                  <span className="label-row">
                    Describe the request
                    <small>{source.length}/2000</small>
                  </span>
                  <textarea
                    maxLength={2000}
                    value={source}
                    placeholder="What do you need, for whom, and why?"
                    onChange={(e) => setSource(e.target.value)}
                  />
                </label>
                <button
                  className="btn secondary"
                  type="button"
                  disabled={source.trim().length < 10}
                  onClick={() => send(true)}
                >
                  {busy === "extract" ? "Preparing fields…" : "Suggest fields"}
                </button>
                {suggestion && (
                  <Notice tone={suggestion.ok ? "success" : "error"}>
                    {suggestion.text}
                  </Notice>
                )}
              </div>
            )}
          </div>
        )}
        <label>
          <span className="label-row">
            Title <small>{draft.title.length}/120</small>
          </span>
          <input
            name="title"
            required
            maxLength={120}
            value={draft.title}
            placeholder="A short summary of what you need"
            onChange={(e) => field("title", e.target.value)}
            {...invalid("title")}
          />
          {problem("title")}
        </label>
        <label>
          <span className="label-row">
            Description <small>{draft.description.length}/2000</small>
          </span>
          <textarea
            name="description"
            required
            maxLength={2000}
            rows={6}
            value={draft.description}
            placeholder="Include quantities, timing and the reason for the request"
            onChange={(e) => field("description", e.target.value)}
            {...invalid("description")}
          />
          {problem("description")}
        </label>
        <div className="form-row">
          <label>
            Category
            <select
              name="category"
              value={draft.category}
              onChange={(e) =>
                field("category", e.target.value as Draft["category"])
              }
              {...invalid("category")}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {problem("category")}
          </label>
          <fieldset className="choices">
            <legend>Priority</legend>
            <div>
              {priorities.map((p) => (
                <label key={p}>
                  <input
                    type="radio"
                    name="priority"
                    value={p}
                    checked={draft.priority === p}
                    onChange={() => field("priority", p)}
                  />
                  <PriorityLabel priority={p} />
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        {failure && <Notice tone="error">{failure}</Notice>}
        <div className="form-actions">
          <Link className="btn secondary" href={returnTo}>
            {record ? "Discard changes" : "Cancel"}
          </Link>
          <button className="btn primary">
            <Save size={16} aria-hidden />
            {busy === "save"
              ? "Saving…"
              : record
                ? "Save changes"
                : "Save draft"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
