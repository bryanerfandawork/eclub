/** Keuangan project (SQL 033): hitungan & teks yang dipakai server maupun browser. Tidak ada akses database di sini. */

export type ClientType = "instansi" | "client" | "kolaborator";
export const CLIENT_LABEL: Record<ClientType, string> = { instansi: "Instansi", client: "Klien", kolaborator: "Kolaborator" };

export type Deal = {
  workspace_id: string;
  client_type: ClientType;
  client_name: string | null;
  pic_name: string | null;
  pic_wa: string | null;
  value: number;
  pay_due: string | null;
  reminder_template: string | null;
  reminded_at: string | null;
  work_done_at: string | null;
  dreams_saved_at: string | null;
  closed_at: string | null;
};
export type DealCost = { id: string; label: string; amount: number; category: string | null; tx_id: string | null; created_at: string };
export type DealPayment = { id: string; amount: number; paid_on: string; pocket_id: string | null; tx_id: string | null; note: string | null };
export type DealDream = { dream_id: string; amount: number };

export type PayStatus = "none" | "unpaid" | "partial" | "paid";
export const PAY_LABEL: Record<PayStatus, string> = { none: "Nilai belum diisi", unpaid: "Belum dibayar", partial: "Dibayar sebagian", paid: "Lunas" };

export function dealSummary(deal: Pick<Deal, "value"> | null, costs: { amount: number }[], payments: { amount: number }[]) {
  const value = Number(deal?.value ?? 0);
  const cost = costs.reduce((n, c) => n + Number(c.amount), 0);
  const paid = payments.reduce((n, p) => n + Number(p.amount), 0);
  const net = value - cost;
  const left = Math.max(0, value - paid);
  const status: PayStatus = value <= 0 ? "none" : paid <= 0 ? "unpaid" : paid < value ? "partial" : "paid";
  return { value, cost, paid, net, left, status, margin: value > 0 ? Math.round((net / value) * 100) : 0 };
}

/** Nomor WA → format 62xxxxxxxxx. null bila tidak valid. */
export function normalizeWa(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : null;
}

type DreamLite = { id: string; title: string; category: string; target_amount: number | null; saved_amount: number; target_date: string | null };

/**
 * Saran pembagian laba ke mimpi. Yang diutamakan:
 * 1) dana darurat yang belum penuh, 2) mimpi yang tenggatnya paling dekat, 3) pengembangan diri (pendidikan/karier/bisnis),
 * dan tidak melebihi kekurangan dana tiap mimpi. Sisa (bila ada) masuk ke mimpi pertama.
 */
export function suggestSplit(dreams: DreamLite[], net: number, today: string) {
  if (net <= 0 || !dreams.length) return [] as { dream_id: string; amount: number; why: string }[];
  const monthsLeft = (d: string | null) => (d ? Math.max(1, Math.round((Date.parse(d) - Date.parse(today)) / (30.4 * 86_400_000))) : 36);
  const scored = dreams
    .map((d) => {
      const need = d.target_amount ? Math.max(0, Number(d.target_amount) - Number(d.saved_amount)) : null;
      const m = monthsLeft(d.target_date);
      const emergency = d.category === "Dana darurat";
      const growth = ["Pendidikan", "Karier", "Bisnis"].includes(d.category);
      const score = (emergency ? 3 : 1) * (growth ? 1.4 : 1) * (1 / m) * (need === 0 ? 0 : 1);
      const why = emergency ? "dana darurat belum penuh" : d.target_date && m <= 12 ? `tenggat ${m} bulan lagi` : growth ? "pengembangan diri" : "menabung rutin";
      return { d, need, score, why };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  if (!scored.length) return [];
  const total = scored.reduce((n, x) => n + x.score, 0);
  const out = scored.map((x) => {
    const raw = Math.round(((net * x.score) / total) / 1000) * 1000;
    return { dream_id: x.d.id, amount: x.need === null ? raw : Math.min(raw, x.need), why: x.why, need: x.need };
  });
  // Sisa pembulatan / kelebihan: ke mimpi yang masih punya ruang, kalau tidak ada ke mimpi teratas.
  let rest = net - out.reduce((n, x) => n + x.amount, 0);
  for (const o of out) {
    if (rest <= 0) break;
    const room = o.need === null ? rest : Math.max(0, o.need - o.amount);
    const add = Math.min(room, rest);
    o.amount += add;
    rest -= add;
  }
  if (rest !== 0) out[0].amount += rest;
  return out.filter((x) => x.amount > 0).map((x) => ({ dream_id: x.dream_id, amount: x.amount, why: x.why }));
}

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const tgl = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const DEFAULT_REMINDER = `Selamat {waktu}, Bapak/Ibu {pic}. Semoga sehat dan lancar selalu 🙏

Terima kasih atas kepercayaan {klien} kepada kami untuk project *{project}*. {progres}

Izin mengingatkan untuk pembayaran sebesar *{sisa}*{jatuh_tempo}. Bila sudah ditransfer, mohon kabari kami agar bisa segera kami catat.

Terima kasih banyak atas kerja samanya.
Salam,
{nama}`;

export const REMINDER_KEYS = ["{pic}", "{klien}", "{project}", "{sisa}", "{total}", "{jatuh_tempo}", "{nama}"];

/** Isi template pengingat dengan data project. */
export function reminderText(
  tpl: string | null,
  v: { pic: string | null; client: string | null; project: string; left: number; total: number; due: string | null; owner: string; done: boolean; hour: number },
) {
  const waktu = v.hour < 11 ? "pagi" : v.hour < 15 ? "siang" : v.hour < 18 ? "sore" : "malam";
  const map: Record<string, string> = {
    "{waktu}": waktu,
    "{pic}": v.pic || "",
    "{klien}": v.client || "Bapak/Ibu",
    "{project}": v.project,
    "{sisa}": rp(v.left),
    "{total}": rp(v.total),
    "{jatuh_tempo}": v.due ? `, yang jatuh tempo pada ${tgl(v.due)}` : "",
    "{nama}": v.owner,
    "{progres}": v.done ? "Kabar baik, seluruh pekerjaan sudah kami selesaikan." : "Pekerjaan berjalan sesuai rencana.",
  };
  return (tpl?.trim() || DEFAULT_REMINDER).replace(/\{[a-z_]+\}/g, (k) => map[k] ?? k).replace(/Bapak\/Ibu \./g, "Bapak/Ibu.");
}

export const waLink = (wa: string, text: string) => `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
