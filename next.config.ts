import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Laporan PDF (@react-pdf → pdfkit) memuat font standar (Helvetica) dari folder pdfkit saat dijalankan.
  // Vercel hanya menyertakan file yang terdeteksi, jadi folder font ini harus diikutkan manual.
  outputFileTracingIncludes: { "/api/tim/[id]/laporan": ["./node_modules/pdfkit/js/standard-fonts/**"] },
  // Unggah gambar QRIS (maks 2 MB) lewat server action.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Nama tes di tampilan: "Tes Gaya Diri". Tautan lama /disc tetap jalan.
  async redirects() {
    return [{ source: "/disc", destination: "/gaya-diri", permanent: true }];
  },
};

export default nextConfig;
