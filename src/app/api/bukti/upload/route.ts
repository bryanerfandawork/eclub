import { NextResponse } from "next/server";
import { getLimit } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMe } from "@/lib/me";
import { PROOF_BUCKET, PROOF_MAX_MB, PROOF_TYPES } from "@/lib/proof-storage";

export const dynamic = "force-dynamic";

const slug = (v: unknown, max = 40) =>
  String(v ?? "")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, max) || "bukti";

/** "2026-12-13-0935" (WIB). */
function stamp() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}-${p.hour === "24" ? "00" : p.hour}${p.minute}`;
}

/**
 * Minta link unggah sekali pakai ke folder "bukti" (publik) milik EClub.
 * File lalu dikirim langsung dari HP ke penyimpanan (tidak lewat server, jadi video besar tetap bisa).
 * Hasil link-nya bisa dibuka siapa pun tanpa minta izin.
 */
export async function POST(req: Request) {
  if (isDemoMode) return NextResponse.json({ error: "Tidak tersedia di mode demo." }, { status: 400 });
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  if ((await getLimit("drive_upload")) === 0) return NextResponse.json({ error: "Upload bukti khusus member Plus. Tempel link tetap bisa." }, { status: 403 });

  const b = (await req.json().catch(() => ({}))) as { name?: string; type?: string; size?: number; label?: string; folder?: string[] };
  const type = String(b.type ?? "");
  const size = Number(b.size ?? 0);
  if (!PROOF_TYPES.includes(type)) return NextResponse.json({ error: "Jenis file ini belum bisa. Pakai foto, video, PDF, Word, Excel, atau PowerPoint." }, { status: 400 });
  if (!(size > 0) || size > PROOF_MAX_MB * 1024 * 1024) return NextResponse.json({ error: `File terlalu besar (maks ${PROOF_MAX_MB} MB). Video panjang: upload ke YouTube/Drive lalu tempel linknya.` }, { status: 400 });

  const ext = (String(b.name ?? "").match(/\.(\w{2,5})$/)?.[1] ?? type.split("/")[1] ?? "bin").toLowerCase().replace("jpeg", "jpg").replace("quicktime", "mov");
  const folder = (Array.isArray(b.folder) ? b.folder : []).slice(0, 3).map((f) => slug(f, 30)).join("/") || "lainnya";
  const rand = Math.random().toString(36).slice(2, 10);
  const path = `${user.id}/${folder}/${stamp()}-${slug(b.label)}-${rand}.${ext}`;

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Penyimpanan belum siap. Hubungi admin." }, { status: 500 });
  const { data, error } = await admin.storage.from(PROOF_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[bukti] signed url", error?.message);
    const missing = /not found|bucket/i.test(error?.message ?? "");
    return NextResponse.json({ error: missing ? "Penyimpanan bukti belum diaktifkan (SQL 080). Hubungi admin." : "Gagal menyiapkan upload. Coba lagi." }, { status: 500 });
  }
  return NextResponse.json({ uploadUrl: data.signedUrl, url: admin.storage.from(PROOF_BUCKET).getPublicUrl(path).data.publicUrl });
}
