import { createAuthHandler, error, json, isOwner } from "../../../../lib/admin-auth/server.js";

export default createAuthHandler("POST", async ({ supabase, owners, body, res, requestId }) => {
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || password.length > 1024 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return error(res, 400, "INVALID_CREDENTIALS", "Email or password is incorrect.", requestId);
  }

  const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError || !data?.user || !isOwner(data.user, owners)) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return error(res, 401, "INVALID_CREDENTIALS", "Email or password is incorrect.", requestId);
  }

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId);
  const verifiedTotp = (factors?.totp || []).filter(factor => factor.status === "verified");
  if (verifiedTotp.length === 0) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return error(res, 403, "MFA_ENROLLMENT_REQUIRED", "Owner authenticator setup is required before access can be granted.", requestId);
  }

  return json(res, 200, { authenticated: true, mfaRequired: true, factors: verifiedTotp.map(({ id, friendlyName }) => ({ id, friendlyName: friendlyName || "Authenticator app" })) }, requestId);
});
