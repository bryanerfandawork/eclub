import "server-only";
import { dayOf, getMyAgenda } from "./agenda";
import { getChallenges } from "./challenge-server";
import { ago, latestPosts } from "./community";
import { debtHref } from "./debts";
import { diaryFlashbackHint } from "./diary-server";
import { rupiah, tanggalPendek, todayJakarta } from "./format";
import { getJadwal } from "./jadwal-server";
import { getDueSoon } from "./networth-server";
import { getLastReview, getNextLesson } from "./overview-server";
import { daysUntil } from "./reminder";
import { getReminders } from "./reminder-server";
import { getEvents, getMentoring, jam } from "./schedule";
import { lowStock, qtyLabel } from "./shop";
import { canShop, countNewOrders, getMyShop, getShopsSummary } from "./shop-server";
import { getTargetsNow } from "./target-server";
import { getMyWorkspaces } from "./team";
import { quranShown, getQuran } from "./quran-server";
import { pagesOn, started, targetOf } from "./quran";
import { getAmalanku } from "./amalanku-server";
import { countToday, emojiOf, titleFor } from "./amalanku";
import { getIkhtiar } from "./ikhtiar-server";
import { eightWheel } from "./assessments/eight-wheel";
import { getAssessmentResults, getConsistency, getWheelHistory } from "./data";
import { INSIGHTS } from "./disc/insights";
import { getDiscResult } from "./disc/server";
import { getFinNow, monthSummary, ownIds, pocketTxs } from "./finance-server";
import { JALUR, JALUR_HREF } from "./jalur/data";
import { getJalur } from "./jalur/server";
import { PLACEMENT_KEY, type Placement } from "./placement";
import { getLimit } from "./plans";
import { SEF_STEPS } from "./sef";
import { isDemoMode } from "./supabase/config";
import { PEKAN, TES, type LiveKey, type MiniData, type MiniRow } from "./today-cards";
import { WHEEL_AREAS } from "./types";

const SHOW = 3;
const clockOf = (iso: string) => `${new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB`;
const when = (d: string, today: string) => {
  const n = daysUntil(today, d);
  return n < 0 ? "Terlewat" : n === 0 ? "Hari ini" : n === 1 ? "Besok" : tanggalPendek(d);
};

/** Nilai paling tinggi dan paling rendah dari satu roda, sebagai satu kalimat pendek. */
const edges = (list: { label: string; value: number }[]) => {
  const s = [...list].sort((a, b) => b.value - a.value);
  return `Kuat: ${s[0].label}. Perlu dijaga: ${s[s.length - 1].label}`;
};
const avg = (list: { value: number }[]) => (list.reduce((n, x) => n + x.value, 0) / list.length).toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** Hasil tes, sumbernya sama dengan Kartu Karakter di Taman. Yang belum diisi menjadi ajakan, yang terkunci mengarah ke Plus. */
const TEST = {
  disc: async (): Promise<MiniRow> => {
    const [d, limit] = await Promise.all([getDiscResult(), getLimit("disc_test")]);
    const x = d ? INSIGHTS[d.result.natural.primary] : null;
    return x ? { icon: "💺", title: x.tagline, note: `People Style: ${x.name}`, href: "/gaya-diri" } : { icon: "💺", title: "People Style", note: limit === 0 ? "Terbuka di Plus" : "Cara Anda menghadapi orang, 10 menit", href: "/gaya-diri" };
  },
  jalur: async (): Promise<MiniRow> => {
    const [j, limit] = await Promise.all([getJalur(), getLimit("jalur_test")]);
    const x = j ? JALUR[j.result.rank[0]] : null;
    return x ? { icon: x.emoji, title: x.name, note: `Talent Type: ${x.job}`, href: JALUR_HREF } : { icon: "🌟", title: "Talent Type", note: limit === 0 ? "Terbuka di Plus" : "Kenali bakat bawaan Anda, 5 menit", href: JALUR_HREF };
  },
  posisi: async (): Promise<MiniRow> => {
    const p = ((await getAssessmentResults(PLACEMENT_KEY, 1))[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement;
    const name = p === "spark" ? "Spark" : SEF_STEPS.find((s) => s.key === p)?.name;
    return name ? { icon: "📍", title: name, note: "Growth Stage: tahap Anda sekarang", href: "/posisi" } : { icon: "📍", title: "Growth Stage", note: "Lihat tahap Anda, 3 menit", href: "/posisi" };
  },
  hidup: async (): Promise<MiniRow> => {
    const [[w], limit] = await Promise.all([getWheelHistory(1), getLimit("wheel_test")]);
    const list = w ? WHEEL_AREAS.map((a) => ({ label: a.label.split(" & ")[0], value: Number((w.scores as unknown as Record<string, number>)[a.key] ?? 0) })) : null;
    return list ? { icon: "❤️", title: "Life Balance", note: edges(list), value: avg(list), href: "/wheel-of-life" } : { icon: "❤️", title: "Life Balance", note: limit === 0 ? "Terbuka di Plus" : "Cek keseimbangan hidup Anda, 2 menit", href: "/wheel-of-life" };
  },
  usaha: async (): Promise<MiniRow> => {
    const [[r], limit] = await Promise.all([getAssessmentResults("8-wheel-entrepreneur", 1), getLimit("assessment_attempts")]);
    const list = r ? eightWheel.dimensions.map((d) => ({ label: d.short ?? d.label, value: Number((r.scores as unknown as Record<string, number>)[d.key] ?? 0) })) : null;
    const href = "/assessment/8-wheel-entrepreneur";
    return list ? { icon: "🛠️", title: "Business Skills", note: edges(list), value: avg(list), href } : { icon: "🛠️", title: "Business Skills", note: limit === 0 ? "Terbuka di Plus" : "Ukur keterampilan usaha Anda, 8 menit", href };
  },
};

/** Performa 7 hari: angkanya sama dengan Kartu Pekan Ini, ditambah uang pribadi dibanding 7 hari sebelumnya. */
async function pekan(): Promise<MiniData> {
  const from = todayJakarta(-6);
  const money = async () => {
    if (isDemoMode) return null;
    const { pockets, books } = await getFinNow();
    const txs = await pocketTxs(ownIds(pockets, books), todayJakarta(-13), todayJakarta(1));
    if (!txs.length) return null;
    return { now: monthSummary(txs.filter((t) => t.tx_date >= from), "personal"), before: monthSummary(txs.filter((t) => t.tx_date < from), "personal") };
  };
  const [{ week7: w }, m] = await Promise.all([getConsistency(), money().catch(() => null)]);
  return {
    stats: w ? [{ label: "Hari terisi", value: `${w.activeDays}/7` }, { label: "Tugas selesai", value: `${w.done}` }, { label: "Kebiasaan", value: `${w.habits}` }, { label: "Syukur", value: `${w.syukur}` }] : undefined,
    rows: m
      ? [
          { icon: "⬇️", title: "Uang pribadi masuk", note: `7 hari sebelumnya ${rupiah(m.before.income)}`, value: rupiah(m.now.income), href: "/keuangan" },
          { icon: "⬆️", title: "Uang pribadi keluar", note: `7 hari sebelumnya ${rupiah(m.before.expense)}`, value: rupiah(m.now.expense), href: "/keuangan" },
        ]
      : [],
  };
}

async function ikhtiar(today: string): Promise<MiniRow[]> {
  const [st, ik, q] = await Promise.all([getAmalanku(), getIkhtiar(), quranShown().then((on) => (on ? getQuran() : null))]);
  const c = st.ready && st.rows.length ? countToday(st.rows, st.day) : null;
  const read = q && started(q) && !(q.paused && q.paused >= today) ? q : null;
  return [
    ...(c ? [{ icon: c.next ? emojiOf(c.next.set_key) : "🤲", title: c.next ? titleFor(c.next.set_key, ik.own) : "Amalanku hari ini", note: c.next ? "Amalan berikutnya" : c.total ? "Lengkap hari ini" : "Tidak ada jadwal hari ini", value: c.total ? `${c.done}/${c.total}` : undefined, href: "/amalan?tab=amalanku" }] : [{ icon: "🤲", title: "Pilih satu amalan ringan", href: "/amalan" }]),
    ...(read ? [{ icon: "📖", title: "Bacaan Al-Qur'an", note: "Halaman hari ini", value: `${pagesOn(read.logs, today)}/${targetOf(read, today)}`, href: "/quran" }] : []),
  ];
}

/** Isi kartu mini, paling banyak 3 baris. Semua lewat pembaca fitur aslinya, jadi hak aksesnya sama dengan halamannya. */
const LOAD: Record<LiveKey, (today: string) => Promise<MiniRow[] | MiniData>> = {
  [PEKAN]: pekan,
  [TES]: async () => ({ rows: await Promise.all([TEST.disc(), TEST.jalur(), TEST.posisi(), TEST.hidup(), TEST.usaha()]) }),
  "/gaya-diri": async () => [await TEST.disc()],
  "/jalur-rezeki": async () => [await TEST.jalur()],
  "/posisi": async () => [await TEST.posisi()],
  "/my-life": async () => [await TEST.hidup()],
  "/amalan": ikhtiar,
  "/bisnis": async (today) => {
    const { shop, products, access } = await getMyShop();
    if (!shop) return [{ icon: "🏪", title: "Buka usaha Anda di sini", note: "Kasir, stok, dan laporan di HP", href: "/bisnis" }];
    const sees = canShop(access, "laporan");
    const [fresh, sum] = await Promise.all([countNewOrders(), sees ? getShopsSummary([shop.id], today.slice(0, 7)) : null]);
    const low = products.filter(lowStock).length;
    const s = sum?.[shop.id];
    return [
      ...(s ? [{ icon: "💵", title: "Penjualan bulan ini", note: `${s.count} transaksi selesai`, value: rupiah(s.sales), href: "/bisnis/laporan" }] : []),
      { icon: "🛍️", title: fresh ? `${fresh} pesanan baru` : "Tidak ada pesanan baru", href: fresh ? "/bisnis/pesanan?s=new" : "/bisnis/pesanan", alert: fresh > 0 },
      { icon: "📦", title: low ? `${low} barang menipis` : "Stok aman", href: "/bisnis/stok", alert: low > 0 },
    ];
  },
  "/bisnis/stok": async () => {
    const { products } = await getMyShop();
    return products.filter(lowStock).map((p) => ({ icon: "📦", title: p.name, value: `sisa ${qtyLabel(Number(p.stock ?? 0))}`, href: "/bisnis/stok", alert: true }));
  },
  "/keuangan/tagihan": async (today) => (await getDueSoon(7)).list.map((d) => ({ icon: d.kind === "receivable" ? "🤲" : "🧾", title: d.name, note: when(d.due, today), value: rupiah(Math.min(d.value, d.installment || d.value)), href: debtHref(d), alert: d.due <= today })),
  "/tim": async () =>
    isDemoMode ? [] :
    (await getMyWorkspaces())
      .sort((a, b) => b.late - a.late || b.mine - a.mine || b.open - a.open)
      .map((w) => ({ icon: w.icon || "📁", title: w.name, note: w.late ? `${w.late} terlambat` : w.mine ? `${w.mine} tugas saya` : w.open ? `${w.open} tugas berjalan` : "Semua beres", href: `/tim/${w.id}`, alert: w.late > 0 })),
  "/tim/acara": async (today) => {
    const span = [new Date().toISOString(), new Date(`${todayJakarta(7)}T00:00:00+07:00`).toISOString()] as const;
    const [agenda, jadwal] = await Promise.all([getMyAgenda(...span), getJadwal(...span)]);
    return [
      ...agenda.filter((a) => a.my !== "declined").map((a) => ({ icon: "🗓️", title: a.title, at: a.starts_at, all: a.all_day, href: `/tim/acara/${a.id}` })),
      ...jadwal.map((j) => ({ icon: j.icon, title: j.title, at: j.starts_at, all: false, href: j.href })),
    ]
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      .map((a) => ({ icon: a.icon, title: a.title, note: `${when(dayOf(a.at), today)}${a.all ? "" : `, ${clockOf(a.at)}`}`, href: a.href }));
  },
  "/tantangan": async (today) =>
    (await getChallenges()).items.filter((c) => c.status === "active").map((c) => ({ icon: c.emoji, title: c.title, note: c.logs[today]?.done ? "Selesai hari ini ✓" : "Belum hari ini", href: `/tantangan#tantangan-${c.id}` })),
  "/pengingat": async (today) => {
    const { list, locked } = await getReminders();
    return list
      .filter((r) => r.status === "active" && !locked.has(r.id))
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .map((r) => ({ icon: r.emoji, title: r.title, note: when(r.due_date, today), value: r.amount ? rupiah(r.amount) : undefined, href: "/pengingat", alert: r.due_date <= today }));
  },
  "/diary": async () => {
    const at = await diaryFlashbackHint();
    return at ? [{ icon: "📔", title: `Diary ${at}`, note: "Baca lagi", href: "/diary" }] : [];
  },
  "/learn": async () => {
    const l = await getNextLesson();
    return l ? [{ icon: "🎓", title: l.title, note: l.course, value: `${l.done}/${l.total}`, href: `/learn/${l.slug}/${l.lessonId}` }] : [];
  },
  "/target": async () => (await getTargetsNow()).map((n) => ({ icon: n.done ? "✅" : "🎯", title: n.t.product || (n.unit === "rp" ? "Target uang bulan ini" : "Target jualan"), note: n.unit === "rp" ? `${rupiah(n.got)} dari ${rupiah(n.goal)}` : `${n.got} dari ${n.goal} hari ini`, value: `${n.pct}%`, href: "/target" })),
  "/komunitas": async () => (await latestPosts(SHOW)).map((p) => ({ icon: "💬", title: p.body, note: `${(p.author_name || "Member").split(" ")[0]} · ${ago(p.created_at)}`, href: `/komunitas/${p.id}` })),
  "/event": async () => ((await getEvents()) ?? []).filter((e) => new Date(e.starts_at).getTime() > Date.now()).map((e) => ({ icon: "🎟️", title: e.title, note: `${jam(e.starts_at)}${e.registered ? " · terdaftar ✓" : ""}`, href: "/event" })),
  "/evaluasi#mingguan": async () => {
    const r = await getLastReview();
    return r?.focus ? [{ icon: "🎯", title: r.focus, note: "Fokus dari evaluasi terakhir", href: "/evaluasi#mingguan" }] : [];
  },
  "/mentoring": async () => ((await getMentoring())?.mine ?? []).filter((m) => new Date(m.starts_at).getTime() > Date.now()).map((m) => ({ icon: "🧑‍🏫", title: m.topic, note: jam(m.starts_at), href: "/mentoring" })),
};

export async function loadMini(k: LiveKey): Promise<MiniData> {
  const r = await LOAD[k](todayJakarta());
  return Array.isArray(r) ? { rows: r.slice(0, SHOW) } : r;
}
