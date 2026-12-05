import { createAuthHandler, error, json, requireOwner } from "../../../../../lib/admin-auth/server.js";

export default createAuthHandler("POST", async ({ supabase, owners, res, requestId }) => {
  const owner = await requireOwner(supabase, owners);
  if (owner.status !== 200) return error(res, owner.status, owner.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "Owner authentication is required.", requestId);

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Authenticator setup is temporarily unavailable.", requestId);
  // A previous setup attempt may have created an unverified factor whose QR
  // was never scanned. Remove only those incomplete factors so the owner can
  // safely request a fresh QR. Verified authenticators are never touched.
  const unverified = (factors?.totp || []).filter(factor => factor.status === "unverified");
  for (const factor of unverified) {
    const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (removeError) return error(res, 503, "MFA_RESET_FAILED", "Could not reset the incomplete authenticator setup. Please retry later.", requestId);
  }

  const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "NOVA Control Center" });
  if (enrollError || !data?.id || !data?.totp?.qr_code) return error(res, 503, "MFA_ENROLLMENT_FAILED", "Could not create authenticator setup.", requestId);
  return json(res, 200, { factorId: data.id, qrCode: data.totp.qr_code }, requestId);
});
