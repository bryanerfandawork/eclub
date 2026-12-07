import "server-only";
import { getBooks, getPockets } from "./finance-server";
import { getDreams } from "./data";
import { getMyWorkspaces } from "./team";

/** Pilihan kantong / mimpi / aktivitas untuk disambungkan ke etalase & pesanan. */
export async function shopOptions() {
  const [pockets, books, dreams, works] = await Promise.all([getPockets(), getBooks(), getDreams(), getMyWorkspaces().catch(() => [])]);
  const bookName = (id?: string | null) => (id ? books.find((b) => b.id === id)?.name ?? "Buku bersama" : "Pribadi");
  const pocketOpts = pockets
    .filter((p) => p.own !== false || p.book_id)
    .sort((a, b) => Number(b.wallet === "business") - Number(a.wallet === "business"))
    .map((p) => ({ id: p.id, label: `${p.wallet === "business" ? bookName(p.book_id) : "Pribadi"} · ${p.name}` }));
  return {
    pockets: pocketOpts,
    dreams: dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, label: d.title })),
    works: works.filter((w) => w.role === "owner" || w.role === "admin").map((w) => ({ id: w.id, label: w.name })),
  };
}
