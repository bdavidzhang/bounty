import { getCurrentUser } from "@/lib/session";
import { submitWork } from "@/lib/lifecycle";
import { bountyView, submissionView } from "@/lib/views";
import { fail, guard, ok } from "@/lib/http";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return guard(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("sign in to submit", 401);
    const { id } = await ctx.params;
    const body = await req.json();
    const result = await submitWork(
      id,
      user.id,
      String(body.prUrl ?? ""),
      body.notes ? String(body.notes) : undefined,
    );
    return ok({
      bounty: bountyView(result.bounty, user.id),
      submission: submissionView(result.submission),
      settled: result.settled,
    });
  });
}
