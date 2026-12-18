import { draftSchema } from "./domain";
import { ApiError, dbFailure } from "./api";
import type { session } from "./supabase";
export async function saveDraft(
  user: NonNullable<Awaited<ReturnType<typeof session>>>,
  id: string | null,
  input: unknown,
) {
  if (user.role !== "Creator")
    throw new ApiError(403, "FORBIDDEN", "Only Creators can save drafts.");
  const fields = draftSchema.parse(input);
  const { data, error } = await user.db
    .rpc("save_draft", {
      p_id: id,
      p_title: fields.title,
      p_description: fields.description,
      p_priority: fields.priority,
      p_category: fields.category,
    })
    .single();
  dbFailure(error);
  return data;
}
