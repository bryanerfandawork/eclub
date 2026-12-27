/** Nama depan untuk menyapa. Kosong bila anggota belum mengisi nama: sapaannya dibuat tanpa nama, jangan diganti "Sahabat". */
export const panggil = (full: string | null | undefined): string => (full ?? "").trim().split(/\s+/)[0] ?? "";

/** sapa("Halo", "Rina Dewi") → "Halo Rina"; tanpa nama → "Halo". */
export const sapa = (kata: string, full: string | null | undefined, sambung = " "): string => {
  const n = panggil(full);
  return n ? `${kata}${sambung}${n}` : kata;
};

/** Ganti {nama} atau {name} di pesan admin. Tanpa nama, spasi dan koma di sekitarnya ikut dirapikan. */
export const isiNama = (text: string, name: string): string =>
  name
    ? text.replace(/\{(nama|name)\}/gi, name)
    : text
        .replace(/(^|[.!?][ \t]+)[ \t]*\{(?:nama|name)\}[ \t]*[,:!]?[ \t]*(\S?)/gim, (_, a: string, c: string) => a + c.toUpperCase())
        .replace(/[ \t]*,?[ \t]*\{(nama|name)\}/gi, "");
