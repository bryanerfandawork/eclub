import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { autoJoinInvite, inviteCodeFrom } from "@/lib/invite-join";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const viaGoogle = searchParams.get("via") === "google";
  // Batal di halaman Google atau Google menolak (mis. dibuka di browser dalam aplikasi lain).
  if (viaGoogle && !code) return NextResponse.redirect(`${origin}/masuk?error=google`);
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    const next = searchParams.get("next") ?? "";
    if (!error) {
      if (viaGoogle) return googleDone(request, supabase, origin);
      // Daftar dari link undangan aktivitas: langsung jadi anggota.
      await autoJoinInvite(supabase);
      if (next.startsWith("/") && !next.startsWith("//")) return NextResponse.redirect(`${origin}${next}`);
      // Baru verifikasi email: tampilkan "akun sudah aktif" di Langkah 1.
      // Gmail Android membuka tautan di jendela Chrome kecil (Custom Tab) dengan referrer android-app://.
      const fromApp = (request.headers.get("referer") ?? "").startsWith("android-app://");
      return NextResponse.redirect(`${origin}/lengkapi?verified=1${fromApp ? "&app=1" : ""}`);
    }
    if (viaGoogle) return NextResponse.redirect(`${origin}/masuk?error=google`);
    // Kode ada tetapi sesi gagal dibuat: biasanya tautan dibuka di browser/perangkat lain
    // dari tempat mendaftar. Email sudah terverifikasi oleh Supabase, jadi cukup masuk.
    if (!next) return NextResponse.redirect(`${origin}/masuk?info=terverifikasi`);
  }
  return NextResponse.redirect(`${origin}/masuk?error=konfirmasi`);
}

/**
 * Selesai masuk dengan Google. Akun baru: bawa kode affiliate (?ref) dan tanda "daftar dari undangan tim"
 * seperti pendaftaran biasa, lalu lanjut ke Langkah 1 (/lengkapi → notifikasi → Cek Posisi).
 * Akun lama: langsung ke halaman tujuan atau /mulai.
 */
async function googleDone(request: NextRequest, supabase: Awaited<ReturnType<typeof createClient>>, origin: string) {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const ref = request.cookies.get("eclub_ref")?.value;
  const next = request.cookies.get("eclub_next")?.value;
  const isNew = !!user && Date.now() - new Date(user.created_at).getTime() < 10 * 60 * 1000;
  if (user && isNew) {
    const meta: Record<string, string> = {};
    if (ref && !user.user_metadata?.ref) meta.ref = ref;
    if (next?.startsWith("/gabung/")) meta.via_invite = "1";
    const inviteCode = inviteCodeFrom(next);
    if (inviteCode) meta.invite_code = inviteCode;
    if (Object.keys(meta).length) await supabase.auth.updateUser({ data: meta });
    // Pendaftaran Google tidak membawa kode affiliate saat akun dibuat, jadi dicatat di sini (SQL 044).
    if (ref) await supabase.rpc("claim_referral", { p_code: ref });
    if (inviteCode) await autoJoinInvite(supabase);
    // Asal pendaftar (UTM) dari cookie, dibaca di server setelah kembali dari Google (SQL 060).
    const { recordAcquisition } = await import("@/lib/acquisition-server");
    await recordAcquisition(user.id);
    return NextResponse.redirect(`${origin}/lengkapi`);
  }
  const res = NextResponse.redirect(`${origin}${next && next.startsWith("/") && !next.startsWith("//") ? next : "/mulai"}`);
  if (next) res.cookies.delete("eclub_next");
  return res;
}
