import "server-only";
import { dueAmount } from "./debts";
import { getCustomCats, getPockets } from "./finance-server";
import { buildStory, type Story } from "./finance-story";
import type { CashFlow, Scope } from "./finance-report";
import { todayJakarta } from "./format";
import { getDueSoon, getPass } from "./networth-server";

const rp = (n: number) => `Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
const signed = (n: number) => `${n < 0 ? "minus " : ""}${rp(n)}`;
const long = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Nama baris perjalanan uang, dibedakan supaya pas dengan jenis bukunya. */
export const storyWords = (scope: Pick<Scope, "key" | "business">) =>
  scope.key === ""
    ? { in: "Masuk untuk saya", out: "Belanja saya", other: "Hanya lewat dan pindah" }
    : scope.business
      ? { in: "Pemasukan usaha", out: "Biaya usaha", other: "Bukan untung atau biaya" }
      : { in: "Uang masuk", out: "Uang keluar", other: "Pindah dan lainnya" };

export type OnePage = { story: Story; summary: string; attention: string[]; checked: string; current: boolean };

/** Laporan 1 halaman: satu kalimat, perjalanan uang, belanja terbanyak, dan yang perlu diperhatikan. */
export async function onePage(scope: Scope, cf: CashFlow, to: string): Promise<OnePage> {
  const today = todayJakarta();
  const current = to > today;
  const [cats, pockets, pass, due] = await Promise.all([getCustomCats(), getPockets(), getPass(), getDueSoon(30)]);
  const story = buildStory(cf.txs, scope.ids, cf.closing, cats);
  const left = story.income.total - story.expense.total;
  const mine = scope.key === "" ? "Uang Anda" : `Uang di ${scope.label}`;
  const passLeft = current ? pass.get(scope.key) ?? 0 : 0;
  const first = !story.income.total && !story.expense.total ? "Belum ada pemasukan atau pengeluaran di periode ini." : left > 0 ? `Pemasukan lebih besar ${rp(left)} dari pengeluaran.` : left < 0 ? `Pengeluaran lebih besar ${rp(left)} dari pemasukan.` : "Pemasukan dan pengeluaran sama besar.";
  const move = story.closing === story.opening ? `${mine} tetap ${signed(story.closing)}` : `${mine} ${story.closing > story.opening ? "naik" : "turun"} dari ${signed(story.opening)} menjadi ${signed(story.closing)}`;
  const summary = `${first} ${move}${passLeft > 0 ? `, termasuk ${rp(passLeft)} uang lewat milik orang lain` : ""}.`;
  const attention: string[] = [];
  if (current) {
    if (story.closing < 0) attention.push("Saldo tercatat minus. Biasanya saldo awal belum diisi. Buka Keuangan, lalu tekan Cocokkan saldo.");
    if (passLeft > 0) attention.push(`Uang lewat ${rp(passLeft)} belum diteruskan.`);
    for (const d of due.list.filter((x) => (x.book_id ?? "") === scope.key).slice(0, 4)) attention.push(`${d.name} ${rp(dueAmount(d))} ${d.kind === "receivable" ? "seharusnya diterima" : d.due < today ? "sudah lewat jatuh tempo" : "jatuh tempo"} ${long(d.due)}.`);
  }
  const mineP = pockets.filter((p) => scope.ids.includes(p.id));
  const dates = mineP.map((p) => p.checked_at).filter((x): x is string => !!x).map((x) => new Date(x).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })).sort();
  const checked = !dates.length ? "Saldo belum pernah dicocokkan dengan saldo asli." : dates.length < mineP.length ? `${dates.length} dari ${mineP.length} kantong sudah dicocokkan dengan saldo asli.` : `Saldo dicocokkan dengan saldo asli pada ${long(dates[0])}.`;
  return { story, summary, attention, checked, current };
}
