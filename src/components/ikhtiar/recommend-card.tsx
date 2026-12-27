import type { ChallengeCat } from "@/lib/challenge";
import { getHajatCtx } from "@/lib/amalanku-server";
import { hajatOfGoal, matchHajat, type HajatKey } from "@/lib/hajat";
import { HajatCard } from "./hajat-card";

/** Ikhtiar langit untuk satu mimpi atau tantangan: dibaca dari judulnya, lalu kategorinya. */
export async function IkhtiarCard({ title, cat, what, id, baru }: { title: string; cat: ChallengeCat; what: "mimpi" | "tantangan"; id: string; /** Baru dibuat: langsung terbuka. */ baru?: boolean }) {
  const ctx = await getHajatCtx();
  return <HajatCard ctx={ctx} id={`${what}-${id}`} keys={hajatOfGoal(title, cat, ctx.faith)} title={`Ikhtiar langit untuk ${what} ini`} dream={what === "mimpi" ? { id } : undefined} tutup={!baru && what === "tantangan"} />;
}

/** Sesudah Jurnal Syukur: suasana hati berat = penguat hati, selain itu menjaga syukur. */
export async function IkhtiarSyukur({ mood, items, day }: { mood: number | null; items: string[]; day: string }) {
  const ctx = await getHajatCtx();
  const berat = !!mood && mood <= 2;
  const lain = matchHajat(items.join(". "), ctx.faith).filter((k) => k !== "syukur" && k !== "sedih");
  const keys: HajatKey[] = [berat ? "sedih" : "syukur", ...lain.slice(0, 2)];
  return <HajatCard key={`${day}${berat}`} ctx={ctx} id={`syukur-${day}`} keys={keys} title={berat ? "Hari ini terasa berat ya" : "Supaya syukurnya terjaga"} sub={berat ? "Peluk dari jauh. Pilih satu yang ringan untuk menguatkan hati." : "Pilih satu amalan kecil sebagai tanda syukur."} />;
}

/** Satu baris ringan di halaman lain (Tagihan, Bisnis). */
export async function IkhtiarSatu({ hajat, title, sub }: { hajat: HajatKey; title: string; sub: string }) {
  const ctx = await getHajatCtx();
  return <HajatCard ctx={ctx} id={`satu-${hajat}`} keys={[hajat]} title={title} sub={sub} tutup />;
}
