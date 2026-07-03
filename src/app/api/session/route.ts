import { getCurrentUser, login, logout } from "@/lib/session";
import { availableBalance, escrowBalance } from "@/lib/ledger";
import { fail, guard, ok } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return ok({ user: null });
  return ok({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      available: availableBalance(user.id),
      escrow: escrowBalance(user.id),
    },
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const { username } = await req.json();
    if (typeof username !== "string" || !username.trim()) {
      return fail("username required");
    }
    const user = await login(username);
    return ok({ user: { id: user.id, username: user.username, displayName: user.displayName } });
  });
}

export async function DELETE() {
  await logout();
  return ok({ user: null });
}
