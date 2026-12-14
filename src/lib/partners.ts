/**
 * Mitra "Telah berkolaborasi bersama" di halaman depan (Ridha, 13 Des 2026).
 * Disimpan di app_settings.landing_partners (jsonb array, urutan = urutan tampil), diatur di Admin > Kolaborasi.
 * Belum pernah diatur = daftar bawaan (tanpa logo, tampil sebagai nama). Logo diunggah admin ke bucket "assets".
 */
export type Partner = { id: string; name: string; logo: string | null; url: string | null };

export const DEFAULT_PARTNERS: Partner[] = [
  { id: "kemenumkm", name: "Kementerian UMKM", logo: null, url: null },
  { id: "pln", name: "PLN", logo: null, url: null },
  { id: "pegadaian", name: "Pegadaian", logo: null, url: null },
  { id: "ugm", name: "Universitas Gadjah Mada", logo: null, url: null },
  { id: "uny", name: "Universitas Negeri Yogyakarta", logo: null, url: null },
];

const httpsUrl = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/i.test(v) ? v : null);

export function parsePartners(raw: unknown): Partner[] {
  if (!Array.isArray(raw)) return DEFAULT_PARTNERS;
  const out: Partner[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 80) : "";
    const id = typeof o.id === "string" ? o.id.slice(0, 40) : "";
    if (!name || !id) continue;
    out.push({ id, name, logo: httpsUrl(o.logo), url: httpsUrl(o.url) });
  }
  return out.slice(0, 40);
}
