import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isDemoMode } from "./config";

/** Semua halaman di src/app/(app). Halaman baru wajib ditambahkan, supaya setelah masuk member kembali ke halaman yang tadi dibuka. */
const PROTECTED = ["/dashboard", "/pengingat", "/journey", "/goals", "/learn", "/profile", "/today", "/panduan-hari", "/fokus", "/wheel-of-life", "/progress", "/my-life", "/assessment", "/admin", "/paket", "/beli", "/pesanan", "/shift", "/posisi", "/disc", "/gaya-diri", "/jalur-rezeki", "/siapa-saya", "/potensi", "/keuangan", "/affiliate", "/mentoring", "/event", "/bahan", "/kebiasaan", "/sertifikat", "/komunitas", "/target", "/income", "/rencana", "/rutinitas", "/rekap", "/evaluasi", "/lengkapi", "/aktifkan-notifikasi", "/tim", "/mulai", "/bisnis", "/kartu", "/avatar", "/juara", "/quran", "/amalan", "/tantangan", "/diary", "/asisten", "/backup", "/bukti", "/pusat-informasi", "/pembaruan", "/kenalan", "/pilih-awal", "/fitur-plus"];
const AUTH_PAGES = ["/masuk", "/daftar"];
/** [halaman aplikasi, halaman pratinjau publik] */
const PUBLIC_PREVIEW: [string, string][] = [
  ["/learn", "/kelas"],
  ["/event", "/acara"],
  ["/mentoring", "/mentoring-1on1"],
];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const ref = request.nextUrl.searchParams.get("ref");
  const next = request.nextUrl.searchParams.get("next");
  const keepRef = (r: NextResponse) => {
    // Affiliate adil (SQL 109): link PERTAMA yang dibuka yang dipegang (60 hari). Link orang lain sesudahnya
    // tidak menimpa, supaya member yang lebih dulu mengajak tidak direbut.
    if (ref && /^[A-Za-z0-9]{3,16}$/.test(ref) && !request.cookies.get("eclub_ref")?.value)
      r.cookies.set("eclub_ref", ref.toUpperCase(), { maxAge: 60 * 60 * 24 * 60, path: "/", sameSite: "lax" });
    // Halaman tujuan setelah daftar/masuk (mis. kelas yang dibagikan affiliate). Bertahan sampai konfirmasi email.
    if (next && [...AUTH_PAGES, "/lengkapi"].includes(request.nextUrl.pathname) && /^\/[A-Za-z0-9/_-]{0,120}(\?[A-Za-z0-9_=&%.+-]{0,160})?$/.test(next) && !next.startsWith("//"))
      r.cookies.set("eclub_next", next, { maxAge: 60 * 60 * 24, path: "/", sameSite: "lax" });
    return r;
  };
  if (isDemoMode) return keepRef(response);

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Kecepatan: getClaims() memeriksa tanda tangan token login langsung di server (tanpa bertanya ke
  // server login Supabase setiap kali pindah halaman). Sesi yang kedaluwarsa tetap diperbarui otomatis.
  // Bila proyek masih memakai kunci lama (HS256), Supabase otomatis kembali ke getUser().
  const { data: claimData } = await supabase.auth.getClaims();
  const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;

  const path = request.nextUrl.pathname;
  const redirectTo = (to: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = search;
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return keepRef(r);
  };

  if (!user) {
    // Tamu (mis. dari link affiliate) melihat versi pratinjau publik dulu, baru daftar saat mau bergabung.
    const pub = PUBLIC_PREVIEW.find(([from]) => path === from || path.startsWith(from + "/"));
    if (pub) return redirectTo(pub[1] + path.slice(pub[0].length));
    // Link resmi harga untuk konten & QR: eclub.co.id/paket. Tamu dibawa ke bagian harga di landing
    // (/#paket), member yang sudah masuk tetap ke halaman Paket di aplikasi.
    if (path === "/paket") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = request.nextUrl.search;
      url.hash = "paket";
      return keepRef(NextResponse.redirect(url));
    }
    if (PROTECTED.some((p) => path === p || path.startsWith(p + "/"))) return redirectTo("/masuk", "?next=" + encodeURIComponent(path + request.nextUrl.search));
  }
  if (user) {
    // Setup 5 langkah sudah selesai (cookie dari /mulai): langsung ke Hari ini, tanpa mampir ke /mulai.
    const start = request.cookies.get("eclub_start")?.value === "today" ? "/today" : "/mulai";
    if (AUTH_PAGES.includes(path) || path === "/") return redirectTo(start);
    if (path === "/mulai" && start === "/today") return redirectTo("/today");
    // Member yang membuka link pratinjau langsung diarahkan ke versi di dalam aplikasi.
    const app = PUBLIC_PREVIEW.find(([, to]) => path === to || path.startsWith(to + "/"));
    if (app) return redirectTo(app[0] + path.slice(app[1].length));
  }

  return keepRef(response);
}
