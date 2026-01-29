import { createClient } from "@supabase/supabase-js";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_ANON_KEY || ""
);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: { message: "Method not allowed", code: "METHOD_NOT_ALLOWED" } });
  }

  try {
    const username = (req.query.username as string)?.toLowerCase();

    if (!username || username.length < 3 || username.length > 20) {
      return res.status(400).json({ error: { message: "Username must be 3-20 characters", code: "INVALID_USERNAME" } });
    }

    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .single();

    return res.status(200).json({ data: { available: !existing } });
  } catch (error) {
    console.error("Error checking username:", error);
    return res.status(500).json({ error: { message: "Failed to check username", code: "INTERNAL_ERROR" } });
  }
}
