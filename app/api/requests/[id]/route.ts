import { z } from "zod";
import { endpoint, body, visibleRequest } from "@/lib/api";
import { saveDraft } from "@/lib/save";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) {
  return endpoint(req, async (user) =>
    visibleRequest(user, (await ctx.params).id),
  );
}
export function PATCH(req: Request, ctx: Context) {
  return endpoint(req, async (user) =>
    saveDraft(user, z.uuid().parse((await ctx.params).id), await body(req)),
  );
}
