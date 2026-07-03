import { getCurrentUser } from "@/lib/session";
import { listBounties } from "@/lib/store";
import { postBounty, sweepIfExpired } from "@/lib/lifecycle";
import { bountyView } from "@/lib/views";
import { fail, guard, ok } from "@/lib/http";

export async function GET() {
  const viewer = await getCurrentUser();
  const bounties = listBounties()
    .map(sweepIfExpired)
    .filter((b) => b.status !== "rejected") // hide cancelled
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((b) => bountyView(b, viewer?.id));
  return ok({ bounties });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("sign in to post a bounty", 401);
    const body = await req.json();
    const tags =
      typeof body.tags === "string"
        ? body.tags.split(",").map((t: string) => t.trim()).filter(Boolean)
        : Array.isArray(body.tags)
          ? body.tags
          : [];
    const bounty = postBounty(user.id, {
      title: String(body.title ?? ""),
      description: String(body.description ?? ""),
      tags,
      reward: Number(body.reward),
      acceptance: {
        summary: String(body.acceptanceSummary ?? "").trim(),
        testCommand: body.testCommand ? String(body.testCommand).trim() : undefined,
        targetRepoUrl: body.targetRepoUrl ? String(body.targetRepoUrl).trim() : undefined,
      },
    });
    return ok({ bounty: bountyView(bounty, user.id) }, 201);
  });
}
