// Plain data-transfer types shared between API responses and client pages.
// (Kept free of server imports so client components can use them.)
import type { AcceptanceSpec, BountyStatus, VerificationStatus } from "./types";

export interface UserRef {
  id: string;
  username: string;
  displayName: string;
}

export interface BountyDTO {
  id: string;
  title: string;
  description: string;
  tags: string[];
  reward: number;
  status: BountyStatus;
  createdAt: string;
  acceptance: AcceptanceSpec;
  poster: UserRef | null;
  solver: UserRef | null;
  claimExpiresAt: string | null;
  submissionCount: number;
  isMine: boolean;
  isClaimedByMe: boolean;
  canClaim: boolean;
}

export interface SubmissionDTO {
  id: string;
  prUrl: string;
  notes: string | null;
  verification: VerificationStatus;
  verificationDetail: string | null;
  createdAt: string;
  solver: { username: string; displayName: string } | null;
}
