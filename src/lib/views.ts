// Shapes domain records into the JSON the UI consumes (enriched with poster
// info and viewer-relative flags). Keeps API routes thin and consistent.
import type { Bounty, Submission } from "./types";
import { getUser, listSubmissionsForBounty } from "./store";

export function bountyView(b: Bounty, viewerId?: string) {
  const poster = getUser(b.posterId);
  const solver = b.claimedById ? getUser(b.claimedById) : undefined;
  return {
    id: b.id,
    title: b.title,
    description: b.description,
    tags: b.tags,
    reward: b.reward,
    status: b.status,
    createdAt: b.createdAt,
    acceptance: b.acceptance,
    poster: poster
      ? { id: poster.id, username: poster.username, displayName: poster.displayName }
      : null,
    solver: solver
      ? { id: solver.id, username: solver.username, displayName: solver.displayName }
      : null,
    claimExpiresAt: b.claimExpiresAt ?? null,
    submissionCount: listSubmissionsForBounty(b.id).length,
    // viewer-relative affordances
    isMine: !!viewerId && b.posterId === viewerId,
    isClaimedByMe: !!viewerId && b.claimedById === viewerId,
    canClaim: !!viewerId && b.status === "open" && b.posterId !== viewerId,
  };
}

export function submissionView(s: Submission) {
  const solver = getUser(s.solverId);
  return {
    id: s.id,
    prUrl: s.prUrl,
    notes: s.notes ?? null,
    verification: s.verification,
    verificationDetail: s.verificationDetail ?? null,
    createdAt: s.createdAt,
    solver: solver ? { username: solver.username, displayName: solver.displayName } : null,
  };
}
