import { createAuthHandler, json } from "../../../../lib/admin-auth/server.js";

export default createAuthHandler("POST", async ({ supabase, res, requestId }) => {
  await supabase.auth.signOut({ scope: "local" });
  return json(res, 200, { signedOut: true }, requestId);
});
