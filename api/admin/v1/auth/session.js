import { createAuthHandler, error, json, requireOwner, getMfaState } from "../../../../lib/admin-auth/server.js";

export default createAuthHandler("GET", async ({ supabase, owners, res, requestId }) => {
  const owner = await requireOwner(supabase, owners);
  if (owner.status !== 200) return error(res, owner.status, owner.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "Owner authentication is required.", requestId);
  const mfa = await getMfaState(supabase);
  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId);
  const verifiedTotp = (factors?.totp || []).filter(factor => factor.status === "verified");
  return json(res, 200, {
    authenticated: true,
    mfaVerified: mfa.verified,
    setupRequired: verifiedTotp.length === 0,
    mfaRequired: verifiedTotp.length > 0 && !mfa.verified,
    factors: verifiedTotp.map(({ id, friendlyName }) => ({ id, friendlyName: friendlyName || "Authenticator app" })),
    user: { id: owner.user.id, email: owner.user.email || null },
  }, requestId);
});
