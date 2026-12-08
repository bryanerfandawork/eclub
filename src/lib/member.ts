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

export type MemberCard = { no: string | null; name: string; tier: Tier; since: number | null; regency: string | null; avatar: string | null; ready: boolean };

/** Kartu member orang yang login. Kode plat diisi sekali dari kota di profil. */
export const getMemberCard = cache(async (): Promise<MemberCard> => {
  if (isDemoMode) return { no: "26AB000001", name: "Member Demo", tier: "plus", since: 2026, regency: null, avatar: null, ready: true };
  const [{ user, row }, account] = await Promise.all([getMe(), getAccount()]);
  const name = row?.full_name || user?.full_name || "Member EClub";
  if (!user) return { no: null, name, tier: "free", since: null, regency: null, avatar: null, ready: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("member_seq, member_year, member_plate, province, regency, avatar_url").eq("id", user.id).maybeSingle();
  if (error || !data?.member_seq) return { no: null, name, tier: account.tier, since: null, regency: null, avatar: null, ready: false };
  let plate = data.member_plate as string | null;
  if (!plate && (data.province || data.regency)) {
    plate = plateCode(data.province as string | null, data.regency as string | null);
    if (plate !== "ID") await supabase.rpc("member_set_plate", { p_plate: plate });
    else plate = null;
  }
  const year = Number(data.member_year) || null;
  return { no: formatMemberNo(year, plate, Number(data.member_seq)), name, tier: account.tier, since: year ? 2000 + year : null, regency: (data.regency as string | null) ?? null, avatar: (data.avatar_url as string | null) ?? null, ready: true };
});

// ---------------------------------------------------------------------------
// QR kartu member: TETAP (statis) supaya kartu bisa dicetak. Isinya nomor urut member +
// tanda tangan server, jadi tidak bisa dipalsukan. Saat dipindai, merchant melihat foto,
// nama, nomor & tingkat member untuk dicocokkan dengan orangnya.
// ---------------------------------------------------------------------------
const secret = () => process.env.MEMBER_QR_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "eclub-demo";
const sign = (seq: string) => createHmac("sha256", secret()).update("eclub-member-card:" + seq).digest("base64url").slice(0, 12);

/** Link QR kartu member (tetap). */
export async function memberQr(): Promise<{ url: string } | null> {
  if (isDemoMode) return { url: `${SITE}/m/1.${sign("1")}` };
  const { user } = await getMe();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("member_seq").eq("id", user.id).maybeSingle();
  const seq = data?.member_seq ? String(data.member_seq) : null;
  return seq ? { url: `${SITE}/m/${seq}.${sign(seq)}` } : null;
}

export type VerifiedMember = { ok: true; name: string; no: string | null; tier: Tier; since: number | null; avatar: string | null; regency: string | null } | { ok: false; reason: "invalid" | "offline" };

/** Cek QR yang dipindai merchant. */
export async function verifyMemberQr(code: string): Promise<VerifiedMember> {
  const m = code.match(/^(\d{1,9})\.([\w-]{12})$/);
  if (!m) return { ok: false, reason: "invalid" };
  const a = Buffer.from(sign(m[1]));
  const b = Buffer.from(m[2]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "invalid" };
  if (isDemoMode) return { ok: true, name: "Member Demo", no: "26AB000001", tier: "plus", since: 2026, avatar: null, regency: "34.71" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, reason: "offline" };
  const { data } = await admin.from("profiles").select("id, full_name, member_seq, member_year, member_plate, avatar_url, regency").eq("member_seq", Number(m[1])).maybeSingle();
  if (!data) return { ok: false, reason: "invalid" };
  const { data: tier } = await admin.rpc("member_tier", { p_uid: data.id });
  const year = Number(data.member_year) || null;
  return {
    ok: true,
    name: (data.full_name as string) || "Member EClub",
    no: formatMemberNo(year, data.member_plate as string | null, Number(data.member_seq)),
    tier: ((tier as Tier) || "free") as Tier,
    since: year ? 2000 + year : null,
    avatar: (data.avatar_url as string | null) ?? null,
    regency: (data.regency as string | null) ?? null,
  };
}

/** Id member dari isi QR kartu (link /m/<seq>.<tanda> atau kodenya saja). Dipakai Kasir. */
export async function memberIdFromQr(text: string): Promise<string | null> {
  const code = text.trim().split(/[/?#]/).filter(Boolean).find((x) => /^\d{1,9}\.[\w-]{12}$/.test(x)) ?? "";
  const m = code.match(/^(\d{1,9})\.([\w-]{12})$/);
  if (!m) return null;
  const a = Buffer.from(sign(m[1]));
  const b = Buffer.from(m[2]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("profiles").select("id").eq("member_seq", Number(m[1])).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}
