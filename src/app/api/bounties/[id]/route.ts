import { getCurrentUser } from "@/lib/session";
import { getBounty, listSubmissionsForBounty } from "@/lib/store";
import { sweepIfExpired } from "@/lib/lifecycle";
import { bountyView, submissionView } from "@/lib/views";
import { fail, ok } from "@/lib/http";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const raw = getBounty(id);
  if (!raw) return fail("bounty not found", 404);
  const viewer = await getCurrentUser();
  const b = sweepIfExpired(raw);
  const submissions = listSubmissionsForBounty(id)
    .sort((a, s) => Date.parse(s.createdAt) - Date.parse(a.createdAt))
    .map(submissionView);
  return ok({ bounty: bountyView(b, viewer?.id), submissions });
}
