import { handleVercelRequest } from "../_adapter.js";
import { onRequest } from "../../../../admin-control-center/functions/api/admin/v1/data/[[path]].js";

export default async function handler(req, res) {
  return handleVercelRequest(req, res, onRequest);
}
