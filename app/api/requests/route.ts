import { z } from "zod";
import { endpoint, body, dbFailure } from "@/lib/api";
import { statuses } from "@/lib/domain";
import { saveDraft } from "@/lib/save";
export function POST(req: Request) {
  return endpoint(
    req,
    async (user) => saveDraft(user, null, await body(req)),
    201,
  );
}
export function GET(req: Request) {
  return endpoint(req, async (user) => {
    const params = z
      .strictObject({
        status: z.enum(statuses).optional(),
        page: z.coerce.number().int().min(1).max(100000).default(1),
      })
      .parse(Object.fromEntries(new URL(req.url).searchParams));
    let query = user.db.from("requests").select("*", { count: "exact" });
    if (params.status) query = query.eq("status", params.status);
    const start = (params.page - 1) * 25;
    const { data, count, error } = await query
      .order("updated_at", { ascending: false })
      .order("id")
      .range(start, start + 24);
    dbFailure(error);
    return { items: data, total: count, page: params.page };
  });
}
