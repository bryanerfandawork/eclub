import { NextResponse } from "next/server";
import { getLimit } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { getMe } from "@/lib/me";
import { cleanName, eclubFolder, eclubToken, startUpload } from "@/lib/drive-eclub";

export const dynamic = "force-dynamic";

const MAX_MB = 100;

/** "2026-12-13 09.35" (WIB). */
function stamp() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour === "24" ? "00" : p.hour}.${p.minute}`;
}

/**
 * Siapkan upload bukti ke Drive EClub. Server hanya membuat "link unggah"; file dikirim langsung
 * dari HP ke Google, jadi server EClub tidak terbebani. Bila Drive EClub belum dihubungkan,
 * jawab { mode: "member" } dan HP memakai cara lama (Drive member sendiri).
 */
export async function POST(req: Request) {
  if (isDemoMode) return NextResponse.json({ mode: "member" });
  const { user, row } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { name?: string; type?: string; size?: number; label?: string; folder?: string[] };
  // Bukti tugas Aktivitas: anggota akun gratis yang diundang juga boleh upload (Drive EClub).
  const team = Array.isArray(b.folder) && b.folder[0] === "Bukti Tugas";
  const t = await eclubToken();
  if (!t) {
    if ((await getLimit("drive_upload")) === 0) return NextResponse.json({ error: "Upload bukti khusus member Plus. Tempel link tetap bisa." }, { status: 403 });
    return NextResponse.json({ mode: "member" });
  }
  if (!team && (await getLimit("drive_upload")) === 0) return NextResponse.json({ error: "Upload bukti khusus member Plus. Tempel link tetap bisa." }, { status: 403 });

  const size = Number(b.size ?? 0);
  if (!(size > 0) || size > MAX_MB * 1024 * 1024) return NextResponse.json({ error: `File terlalu besar (maks ${MAX_MB} MB).` }, { status: 400 });
  const type = String(b.type || "application/octet-stream").slice(0, 120);

  const folder = (Array.isArray(b.folder) ? b.folder : []).slice(0, 3).map(String);
  const who = cleanName(row?.full_name || user.full_name || user.email.split("@")[0] || "Member");
  // Rapi: Bukti Tugas > aktivitas > tugas (dari `folder`), Bukti Keuangan > member > 2026-12, Bukti Lainnya.
  const path = folder[0] === "Bukti Keuangan" ? [folder[0], who, stamp().slice(0, 7)] : folder.length ? folder : ["Bukti Lainnya"];
  const parent = await eclubFolder(t, path);

  const original = String(b.name ?? "");
  const ext = original.match(/\.\w{1,5}$/)?.[0] ?? "";
  const base = original && !/^(image|blob)(\.\w+)?$/i.test(original) ? original.replace(/\.\w+$/, "") : "";
  const name = [stamp(), cleanName(String(b.label ?? "Bukti")), who, base && cleanName(base)].filter(Boolean).join(" - ").slice(0, 160) + ext;
  const code = crypto.randomUUID().replace(/-/g, "");
  const origin = req.headers.get("origin") || new URL(req.url).origin;

  const uploadUrl = await startUpload(
    t,
    {
      name,
      description: `Bukti dari aplikasi EClub (eclub.co.id) oleh ${who}. Dihapus otomatis sesuai aturan EClub kecuali di-backup.`,
      appProperties: { eclubUpload: code, eclubUser: user.id },
      ...(parent ? { parents: [parent] } : {}),
    },
    type,
    size,
    origin,
  );
  if (!uploadUrl) return NextResponse.json({ error: "Gagal menyiapkan upload. Coba lagi." }, { status: 502 });
  return NextResponse.json({ mode: "eclub", uploadUrl, code });
}
