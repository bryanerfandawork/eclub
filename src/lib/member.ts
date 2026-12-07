import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import { getMe } from "./me";
import { getAccount, type Tier } from "./plans";
import { formatMemberNo, plateCode } from "./plates";
import { SITE } from "./share";

export type MemberCard = { no: string | null; name: string; tier: Tier; since: number | null; regency: string | null; ready: boolean };

/** Kartu member orang yang login. Kode plat diisi sekali dari kota di profil. */
export const getMemberCard = cache(async (): Promise<MemberCard> => {
  if (isDemoMode) return { no: "26AB000001", name: "Member Demo", tier: "plus", since: 2026, regency: null, ready: true };
  const [{ user, row }, account] = await Promise.all([getMe(), getAccount()]);
  const name = row?.full_name || user?.full_name || "Member EClub";
  if (!user) return { no: null, name, tier: "free", since: null, regency: null, ready: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("member_seq, member_year, member_plate, province, regency").eq("id", user.id).maybeSingle();
  if (error || !data?.member_seq) return { no: null, name, tier: account.tier, since: null, regency: null, ready: false };
  let plate = data.member_plate as string | null;
  if (!plate && (data.province || data.regency)) {
    plate = plateCode(data.province as string | null, data.regency as string | null);
    if (plate !== "ID") await supabase.rpc("member_set_plate", { p_plate: plate });
    else plate = null;
  }
  const year = Number(data.member_year) || null;
  return { no: formatMemberNo(year, plate, Number(data.member_seq)), name, tier: account.tier, since: year ? 2000 + year : null, regency: (data.regency as string | null) ?? null, ready: true };
});

// ---------------------------------------------------------------------------
// QR kartu member: berganti tiap 60 detik, berlaku 3 menit, ditandatangani server
// supaya screenshot kartu tidak bisa dipakai orang lain.
// ---------------------------------------------------------------------------
const secret = () => process.env.MEMBER_QR_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "eclub-demo";
const sign = (payload: string) => createHmac("sha256", secret()).update("eclub-member:" + payload).digest("base64url").slice(0, 16);

/** Kode QR untuk member ini (id pengguna disamarkan dengan tanda tangan). */
export async function memberQr(): Promise<{ url: string; exp: number } | null> {
  const user = isDemoMode ? null : (await getMe()).user;
  if (!user && !isDemoMode) return null;
  const id = user?.id ?? "00000000-0000-0000-0000-000000000000";
  const exp = Math.floor(Date.now() / 1000) + 180;
  const payload = `${id.replace(/-/g, "")}.${exp.toString(36)}`;
  return { url: `${SITE}/m/${payload}.${sign(payload)}`, exp };
}

export type VerifiedMember = { ok: true; name: string; no: string | null; tier: Tier; since: number | null } | { ok: false; reason: "expired" | "invalid" | "offline" };

/** Cek QR yang dipindai merchant. */
export async function verifyMemberQr(code: string): Promise<VerifiedMember> {
  const m = code.match(/^([0-9a-f]{32})\.([0-9a-z]+)\.([\w-]{16})$/);
  if (!m) return { ok: false, reason: "invalid" };
  const payload = `${m[1]}.${m[2]}`;
  const a = Buffer.from(sign(payload));
  const b = Buffer.from(m[3]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "invalid" };
  if (parseInt(m[2], 36) < Math.floor(Date.now() / 1000)) return { ok: false, reason: "expired" };
  if (isDemoMode) return { ok: true, name: "Member Demo", no: "26AB000001", tier: "plus", since: 2026 };
  const admin = createAdminClient();
  if (!admin) return { ok: false, reason: "offline" };
  const id = m[1].replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const { data } = await admin.from("profiles").select("full_name, member_seq, member_year, member_plate").eq("id", id).maybeSingle();
  if (!data) return { ok: false, reason: "invalid" };
  const { data: tier } = await admin.rpc("member_tier", { p_uid: id });
  const year = Number(data.member_year) || null;
  return { ok: true, name: (data.full_name as string) || "Member EClub", no: formatMemberNo(year, data.member_plate as string | null, Number(data.member_seq)), tier: ((tier as Tier) || "free") as Tier, since: year ? 2000 + year : null };
}
