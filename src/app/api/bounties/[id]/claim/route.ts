import { getCurrentUser } from "@/lib/session";
import { claimBounty } from "@/lib/lifecycle";
import { bountyView } from "@/lib/views";
import { fail, guard, ok } from "@/lib/http";

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return guard(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("sign in to claim", 401);
    const { id } = await ctx.params;
    const bounty = claimBounty(id, user.id);
    return ok({ bounty: bountyView(bounty, user.id) });
  });
}
