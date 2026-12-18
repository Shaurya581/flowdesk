import { z } from "zod";
import { sameOrigin } from "./origin";
import { configured, session } from "./supabase";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function endpoint(
  req: Request,
  work: (
    user: NonNullable<Awaited<ReturnType<typeof session>>>,
  ) => Promise<unknown>,
  status = 200,
) {
  try {
    if (req.method !== "GET" && !sameOrigin(req.headers))
      throw new ApiError(
        403,
        "FORBIDDEN",
        "Use this workspace to make changes.",
      );
    if (!configured())
      throw new ApiError(
        503,
        "WORKSPACE_UNAVAILABLE",
        "The workspace connection is pending.",
      );
    const user = await session();
    if (!user)
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
    return Response.json(
      { success: true, data: await work(user) },
      { status, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (cause) {
    let e = new ApiError(
      500,
      "INTERNAL_ERROR",
      "The request could not be completed.",
    );
    if (cause instanceof ApiError) e = cause;
    if (cause instanceof z.ZodError) {
      const issue = cause.issues[0];
      e = new ApiError(
        422,
        "INVALID_INPUT",
        [issue.path.join("."), issue.message].filter(Boolean).join(": "),
      );
    }
    return Response.json(
      { success: false, error: { code: e.code, message: e.message } },
      { status: e.status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export async function body(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw new ApiError(415, "INVALID_CONTENT_TYPE", "Send JSON.");
  const reader = req.body?.getReader();
  if (!reader)
    throw new ApiError(400, "INVALID_JSON", "A JSON body is required.");
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.byteLength;
    if (length > 32768) {
      await reader.cancel();
      throw new ApiError(413, "PAYLOAD_TOO_LARGE", "The request is too large.");
    }
    chunks.push(part.value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Enter a valid JSON object.");
  }
}
export function dbFailure(err: { code: string } | null) {
  if (!err) return;
  const messages: Record<string, [number, string, string]> = {
    PGRST103: [
      416,
      "PAGE_OUT_OF_RANGE",
      "This page is outside the available results.",
    ],
    PT401: [401, "UNAUTHENTICATED", "Sign in to continue."],
    PT403: [403, "FORBIDDEN", "You cannot perform this action."],
    PT404: [404, "NOT_FOUND", "Request unavailable."],
    PT409: [
      409,
      "INVALID_TRANSITION",
      "This request has changed. Refresh to see its current status.",
    ],
    PT422: [422, "INVALID_INPUT", "Check the request fields."],
  };
  throw new ApiError(
    ...(messages[err.code] ??
      ([
        500,
        "DATABASE_ERROR",
        "Unable to complete the database operation.",
      ] as const)),
  );
}
export async function visibleRequest(
  user: NonNullable<Awaited<ReturnType<typeof session>>>,
  id: string,
) {
  const { data, error } = await user.db
    .from("requests")
    .select("*")
    .eq("id", z.uuid().parse(id))
    .maybeSingle();
  dbFailure(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Request unavailable.");
  return data;
}
