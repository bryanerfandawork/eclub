import "server-only";
import { randomBytes } from "crypto";
import { createAdminClient } from "./supabase/admin";

/** Token rahasia link CSV untuk Google Sheets (IMPORTDATA). Disimpan di push_secrets (hanya service role). */
const KEY = "acq_feed_token";

export async function getFeedToken(rotate = false): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  if (!rotate) {
    const { data } = await admin.from("push_secrets").select("value").eq("key", KEY).maybeSingle();
    if (data?.value) return data.value as string;
  }
  const token = randomBytes(18).toString("base64url");
  const { error } = await admin.from("push_secrets").upsert({ key: KEY, value: token }, { onConflict: "key" });
  return error ? null : token;
}

export async function checkFeedToken(token: string) {
  const admin = createAdminClient();
  if (!admin || token.length < 20) return null;
  const { data } = await admin.from("push_secrets").select("value").eq("key", KEY).maybeSingle();
  return data?.value && data.value === token ? admin : null;
}
