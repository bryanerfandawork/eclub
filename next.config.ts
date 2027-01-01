import type { NextConfig } from "next";

// Tanda versi yang ikut di aplikasi (klien) dan di /api/versi (server), untuk tahu ada rilis baru.
const BUILD = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || "lokal";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD: BUILD },
  // Laporan PDF (@react-pdf → pdfkit) memuat font standar (Helvetica) dari folder pdfkit saat dijalankan.
  // Vercel hanya menyertakan file yang terdeteksi, jadi folder font ini harus diikutkan manual.
  outputFileTracingIncludes: { "/api/tim/[id]/laporan": ["./node_modules/pdfkit/js/standard-fonts/**"], "/api/keuangan/laporan/pdf": ["./node_modules/pdfkit/js/standard-fonts/**"], "/api/keuangan/klaim/pdf": ["./node_modules/pdfkit/js/standard-fonts/**"], "/api/tantangan/[id]/pdf": ["./node_modules/pdfkit/js/standard-fonts/**"], "/api/gaji/slip/[id]": ["./node_modules/pdfkit/js/standard-fonts/**"] },
  // Unggah gambar QRIS (maks 2 MB) lewat server action.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Nama tes di tampilan: "Tes Gaya Diri". Tautan lama /disc tetap jalan.
  // Header keamanan dasar untuk semua halaman (tidak mengubah tampilan):
  // HSTS = selalu pakai https; nosniff; tidak boleh ditanam di situs lain (anti clickjacking);
  // referrer dibatasi; kamera/mikrofon/lokasi hanya untuk EClub sendiri (kasir scan QR, foto nota, check-in lokasi).
  async headers() {
    return [
      // Teks & huruf Al-Qur'an tidak pernah berubah di alamat yang sama. Isi baru = folder baru (v2).
      { source: "/quran/v1/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), interest-cohort=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/disc", destination: "/gaya-diri", permanent: true },
      // My Progress digabung ke Evaluasi, Pasar Koleksi menjadi Tukar Koleksi (13 & 14 Des 2026).
      // Halaman dobel digabung (Ridha, 1 Jan 2027).
      { source: "/rekap", destination: "/siapa-saya#rekap", permanent: true },
      { source: "/rutinitas", destination: "/tim#baru", permanent: true },
      { source: "/progress", destination: "/evaluasi#progres", permanent: true },
      { source: "/avatar/pasar", destination: "/avatar/tukar", permanent: true },
    ];
  },
};

export default nextConfig;
