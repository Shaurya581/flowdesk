"use client";
import { useSyncExternalStore } from "react";
const format = (value: string, timeZone?: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(value));
const unchanging = () => () => {};
// The server can't know the reader's time zone, so it sends the UTC date and
// the browser swaps in the local one.
export function LocalDate({ value }: { value: string | null }) {
  const text = useSyncExternalStore(
    unchanging,
    () => (value ? format(value) : "—"),
    () => (value ? format(value, "UTC") : "—"),
  );
  return value ? <time dateTime={value}>{text}</time> : text;
}
