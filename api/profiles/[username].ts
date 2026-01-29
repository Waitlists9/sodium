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

    if (!username) {
      return res.status(400).json({ error: { message: "Username required", code: "INVALID_USERNAME" } });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, created_at")
      .eq("username", username)
      .single();

    if (!profile) {
      return res.status(200).json({ data: { profile: null } });
    }

    // Get wallets for this profile
    const { data: wallets } = await supabase
      .from("wallets")
      .select("chain, address")
      .eq("profile_id", profile.id);

    return res.status(200).json({
      data: {
        profile: {
          id: profile.id,
          username: profile.username,
          wallets: (wallets || []).map((w) => ({ chain: w.chain, address: w.address })),
          createdAt: profile.created_at,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    return res.status(500).json({ error: { message: "Failed to fetch profile", code: "INTERNAL_ERROR" } });
  }
}
