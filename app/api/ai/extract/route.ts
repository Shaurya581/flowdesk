import { z } from "zod";
import { ApiError, body, dbFailure, endpoint } from "@/lib/api";
import { providerConfig, extractDraft, failureReason } from "@/lib/extract";
export function POST(req: Request) {
  return endpoint(req, async (user) => {
    if (user.role !== "Creator")
      throw new ApiError(403, "FORBIDDEN", "Only Creators can prepare drafts.");
    const { description } = z
      .strictObject({ description: z.string().trim().min(10).max(2000) })
      .parse(await body(req));
    const config = providerConfig();
    if (!config)
      throw new ApiError(
        503,
        "PROVIDER_UNAVAILABLE",
        "Assisted entry is unavailable. You can fill the fields manually.",
      );
    const { data, error } = await user.db.rpc("claim_extraction");
    dbFailure(error);
    if (!data)
      throw new ApiError(
        429,
        "RATE_LIMIT",
        "Hourly assisted-entry limit reached. You can still enter the request manually.",
      );
    try {
      return await extractDraft(config, description);
    } catch (cause) {
      console.error("Assisted entry failed:", failureReason(cause));
      throw new ApiError(
        502,
        "EXTRACTION_FAILED",
        "Could not extract valid fields. Your text is preserved for manual entry.",
      );
    }
  });
}
