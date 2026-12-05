import { createAuthHandler, error, json, requireOwner } from "../../../../../lib/admin-auth/server.js";

export default createAuthHandler("POST", async ({ supabase, owners, body, res, requestId }) => {
  const owner = await requireOwner(supabase, owners);
  if (owner.status !== 200) return error(res, owner.status, owner.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "Owner authentication is required.", requestId);

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId);
  const factor = (factors?.totp || []).find(item => item.id === body.factorId && item.status === "verified");
  if (!factor) return error(res, 400, "INVALID_FACTOR", "The selected authenticator is not available.", requestId);

  const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor.id });
  if (challengeError || !data?.id) return error(res, 503, "MFA_CHALLENGE_FAILED", "Could not start authenticator verification.", requestId);
  return json(res, 200, { factorId: factor.id, challengeId: data.id }, requestId);
});
