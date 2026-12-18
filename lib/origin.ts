// Compare hosts from headers. Next.js can report req.url as localhost behind a
// proxy or on another hostname, which would reject legitimate changes.
export function sameOrigin(headers: Headers) {
  const origin = headers.get("origin");
  if (!origin) return true;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
