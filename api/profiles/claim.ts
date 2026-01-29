import { createClient } from "@supabase/supabase-js";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_ANON_KEY || ""
);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: { message: "Method not allowed", code: "METHOD_NOT_ALLOWED" } });
  }

  try {
    const { username, wallets } = req.body;

    // Validate username
    if (!username || typeof username !== "string" || username.length < 3 || username.length > 20) {
      return res.status(400).json({ error: { message: "Username must be 3-20 characters", code: "VALIDATION_ERROR" } });
    }

    // Validate wallets
    if (!wallets || !Array.isArray(wallets) || wallets.length === 0) {
      return res.status(400).json({ error: { message: "At least one wallet required", code: "VALIDATION_ERROR" } });
    }

    const lowerUsername = username.toLowerCase();

    // Check if username is already taken
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", lowerUsername)
      .single();

    if (existing) {
      return res.status(409).json({ error: { message: "Username is already taken", code: "USERNAME_TAKEN" } });
    }

    // Create profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .insert({ username: lowerUsername })
      .select()
      .single();

    if (profileError || !profile) {
      console.error("Error creating profile:", profileError);
      return res.status(500).json({ error: { message: "Failed to create profile", code: "INTERNAL_ERROR" } });
    }

    // Create wallets
    const walletsToInsert = wallets.map((w: { chain: string; address: string }) => ({
      profile_id: profile.id,
      chain: w.chain,
      address: w.address,
    }));

    const { data: createdWallets, error: walletsError } = await supabase
      .from("wallets")
      .insert(walletsToInsert)
      .select();

    if (walletsError) {
      console.error("Error creating wallets:", walletsError);
      await supabase.from("profiles").delete().eq("id", profile.id);
      return res.status(500).json({ error: { message: "Failed to create wallets", code: "INTERNAL_ERROR" } });
    }

    return res.status(200).json({
      data: {
        profile: {
          id: profile.id,
          username: profile.username,
          wallets: (createdWallets || []).map((w) => ({ chain: w.chain, address: w.address })),
          createdAt: profile.created_at,
        },
      },
    });
  } catch (error) {
    console.error("Error claiming username:", error);
    return res.status(500).json({ error: { message: "Failed to claim username", code: "INTERNAL_ERROR" } });
  }
}
