import { z } from "zod";
import { ApiError, endpoint, body, dbFailure, visibleRequest } from "@/lib/api";
import { actions, validateStatusTransition } from "@/lib/domain";
export function POST(
  req: Request,
  ctx: { params: Promise<{ id: string; action: string }> },
) {
  return endpoint(req, async (user) => {
    const { id, action } = z
      .object({ id: z.uuid(), action: z.enum(actions) })
      .parse(await ctx.params);
    const review = action === "approve" || action === "reject";
    if ((user.role === "Reviewer") !== review)
      throw new ApiError(403, "FORBIDDEN", "You cannot perform this action.");
    const payload = req.body ? await body(req) : {};
    const comment = review
      ? z
          .strictObject({ comment: z.string().trim().max(2000).optional() })
          .parse(payload).comment
      : null;
    if (!review) z.strictObject({}).parse(payload);
    const current = await visibleRequest(user, id);
    if (
      !validateStatusTransition(
        user.role,
        current.created_by === user.id,
        current.status,
        action,
      )
    )
      throw new ApiError(
        409,
        "INVALID_TRANSITION",
        "The current status does not allow this action.",
      );
    const { data, error } = await user.db
      .rpc("transition_request", {
        p_id: id,
        p_action: action,
        p_comment: comment || null,
      })
      .single();
    dbFailure(error);
    return data;
  });
}
