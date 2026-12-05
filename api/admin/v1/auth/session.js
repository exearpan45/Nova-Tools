import { createAuthHandler, error, json, requireOwner, getMfaState } from "../../../../lib/admin-auth/server.js";

export default createAuthHandler("GET", async ({ supabase, owners, res, requestId }) => {
  const owner = await requireOwner(supabase, owners);
  if (owner.status !== 200) return error(res, owner.status, owner.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "Owner authentication is required.", requestId);
  const mfa = await getMfaState(supabase);
  return json(res, 200, {
    authenticated: true,
    mfaVerified: mfa.verified,
    mfaRequired: !mfa.verified,
    user: { id: owner.user.id, email: owner.user.email || null },
  }, requestId);
});
