import { handleVercelRequest } from "../_adapter.js";
import { onRequest } from "../../../../admin-control-center/functions/api/admin/v1/auth/[[path]].js";

export const config = { api: { bodyParser: { sizeLimit: "8kb" } } };

export default async function handler(req, res) {
  return handleVercelRequest(req, res, onRequest);
}
