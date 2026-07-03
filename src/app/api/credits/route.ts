import { getCurrentUser } from "@/lib/session";
import { availableBalance, escrowBalance, ledgerFor, purchaseCredits } from "@/lib/ledger";
import { fail, guard, ok } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail("sign in", 401);
  return ok({
    available: availableBalance(user.id),
    escrow: escrowBalance(user.id),
    ledger: ledgerFor(user.id),
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("sign in", 401);
    const { amount } = await req.json();
    const n = Math.floor(Number(amount));
    if (!Number.isInteger(n) || n <= 0) return fail("amount must be a positive integer");
    purchaseCredits(user.id, n, "credit purchase");
    return ok({ available: availableBalance(user.id), escrow: escrowBalance(user.id) });
  });
}
