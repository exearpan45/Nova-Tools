import { createAuthHandler, error, json, requireOwner, getMfaState } from "../../../../../lib/admin-auth/server.js";

export default createAuthHandler("POST", async ({ supabase, owners, body, res, requestId }) => {
  const owner = await requireOwner(supabase, owners);
  if (owner.status !== 200) return error(res, owner.status, owner.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "Owner authentication is required.", requestId);

  const factorId = typeof body.factorId === "string" ? body.factorId : "";
  const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
  const code = typeof body.code === "string" ? body.code.replace(/\s/g, "") : "";
  if (!factorId || !challengeId || !/^\d{6,8}$/.test(code)) {
    return error(res, 400, "INVALID_MFA_CODE", "Enter a valid authenticator code.", requestId);
  }

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId);
  const factor = (factors?.totp || []).find(item => item.id === factorId && item.status === "verified");
  if (!factor) return error(res, 400, "INVALID_FACTOR", "The selected authenticator is not available.", requestId);

  const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
  if (verifyError) return error(res, 401, "INVALID_MFA_CODE", "The authenticator code could not be verified.", requestId);

  const mfa = await getMfaState(supabase);
  if (!mfa.verified) return error(res, 403, "MFA_REQUIRED", "Complete multi-factor verification to continue.", requestId);
  return json(res, 200, { authenticated: true, mfaVerified: true, user: { id: owner.user.id, email: owner.user.email || null } }, requestId);
});
