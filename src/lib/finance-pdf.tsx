import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { LOGO_JPG } from "./report-logo";
import { catInfo, type CustomCat } from "./finance";
import type { CashFlow, Line, PL } from "./finance-report";
import type { Statement } from "./finance-statement";
import type { Balance } from "./finance-balance";
import type { CompareRow } from "./finance-compare";
import type { OnePage } from "./finance-onepage";

/** Laporan keuangan PDF (A4): 1 halaman untuk siapa saja, lalu laba rugi, arus kas, neraca, dan rekening koran untuk yang perlu lengkap. */
export const C = { brand: "#8B2220", gold: "#C6A15B", paper: "#FAF7F5", line: "#ECE5E1", ink: "#2F2A29", muted: "#766D6A", success: "#2F7D5B", danger: "#C2410C" };
export const rp = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
export const clean = (s: string | null | undefined) => (s ?? "").replace(/[^\u0000-ɏ–—‘-”•…]/g, "").replace(/\s+/g, " ").trim();
export const tgl = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const s = StyleSheet.create({
  page: { paddingTop: 28, paddingBottom: 44, paddingHorizontal: 32, fontSize: 9.5, color: C.ink, fontFamily: "Helvetica" },
  head: { backgroundColor: C.brand, color: "#FFFFFF", marginTop: -28, marginHorizontal: -32, paddingHorizontal: 32, paddingVertical: 20, flexDirection: "row", alignItems: "center" },
  gold: { height: 3, backgroundColor: C.gold, marginHorizontal: -32 },
  eyebrow: { fontSize: 8, letterSpacing: 1.4, color: C.gold, fontFamily: "Helvetica-Bold" },
  h1: { fontSize: 18, fontFamily: "Helvetica-Bold", marginTop: 3 },
  h2: { fontSize: 13, fontFamily: "Helvetica-Bold", color: C.brand, marginTop: 4, marginBottom: 6 },
  sec: { fontSize: 9.5, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 2 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3.5, borderBottomWidth: 0.6, borderBottomColor: C.line },
  sub: { paddingLeft: 12, color: C.muted },
  num: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 4 },
  big: { flexDirection: "row", marginTop: 14 },
  card: { flex: 1, backgroundColor: C.paper, borderRadius: 8, padding: 12, marginHorizontal: 3 },
  cardL: { fontSize: 8, color: C.muted },
  cardV: { fontSize: 17, fontFamily: "Helvetica-Bold", marginTop: 4 },
  total: { flexDirection: "row", justifyContent: "space-between", backgroundColor: C.brand, color: "#FFFFFF", borderRadius: 6, padding: 10, marginTop: 10 },
  th: { flexDirection: "row", backgroundColor: C.brand, color: "#FFFFFF", paddingVertical: 5, paddingHorizontal: 4, fontFamily: "Helvetica-Bold", fontSize: 8.5 },
  tr: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: C.line, fontSize: 8.5 },
  foot: { position: "absolute", bottom: 18, left: 32, right: 32, fontSize: 7, color: C.muted, flexDirection: "row", justifyContent: "space-between" },
});

const Row = ({ l, v, bold, sub, tone }: { l: string; v: number; bold?: boolean; sub?: boolean; tone?: string }) => (
  <View style={s.row} wrap={false}>
    <Text style={[sub ? s.sub : {}, bold ? { fontFamily: "Helvetica-Bold" } : {}]}>{clean(l)}</Text>
    <Text style={[bold ? { fontFamily: "Helvetica-Bold" } : {}, tone ? { color: tone } : {}]}>{rp(v)}</Text>
  </View>
);
const Lines = ({ list }: { list: Line[] }) => (list.length ? <>{list.map((l) => <Row key={l.label} l={l.label} v={l.amount} sub />)}</> : <Text style={[s.sub, { paddingVertical: 3 }]}>Tidak ada</Text>);

export type FinPdfInput = {
  scopeLabel: string;
  periodLabel: string;
  kinds: string[]; // satu | labarugi | arus | neraca | rekening
  one: OnePage | null;
  words: { in: string; out: string; other: string };
  balance: Balance | null;
  compare: { rows: CompareRow[]; now: string; before: string } | null;
  cf: CashFlow;
  pl: PL | null;
  statements: Statement[];
  /** Kategori sendiri (SQL 112). */
  cats?: CustomCat[];
};

type HeadInput = Pick<FinPdfInput, "scopeLabel" | "periodLabel">;
export function Head({ title, input }: { title: string; input: HeadInput }) {
  return (
    <>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.eyebrow}>{title.toUpperCase()}</Text>
          <Text style={s.h1}>{clean(input.scopeLabel)}</Text>
          <Text style={{ fontSize: 9, opacity: 0.85, marginTop: 2 }}>{clean(input.periodLabel)}</Text>
        </View>
        <Image src={LOGO_JPG} style={{ width: 62, height: 40, borderRadius: 4 }} />
      </View>
      <View style={s.gold} />
    </>
  );
}
export const Foot = ({ input }: { input: HeadInput }) => (
  <View style={s.foot} fixed>
    <Text>Dibuat dengan EClub · eclub.co.id · {clean(input.scopeLabel)} · {clean(input.periodLabel)}</Text>
    <Text render={({ pageNumber, totalPages }) => `Hal ${pageNumber}/${totalPages}`} />
  </View>
);

const T = ({ l, v }: { l: string; v: number }) => (
  <View style={s.total} wrap={false}><Text style={{ fontFamily: "Helvetica-Bold" }}>{l}</Text><Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12 }}>{rp(v)}</Text></View>
);
const plus = (n: number) => `${n > 0 ? "+" : ""}${rp(n)}`;

/** Halaman 1: selesai dibaca siapa saja dalam satu halaman. */
function One({ input, one }: { input: FinPdfInput; one: OnePage }) {
  const { story: st } = one, w = input.words;
  const top = st.expense.lines.slice(0, 5);
  const rest = st.expense.total - top.reduce((n, l) => n + l.amount, 0);
  const bars = rest > 0 ? [...top, { key: "sisa", label: "Kategori lain", amount: rest, count: 0 }] : top;
  const line = { flexDirection: "row" as const, justifyContent: "space-between" as const, paddingVertical: 7, borderBottomWidth: 0.6, borderBottomColor: C.line, fontSize: 11 };
  return (
    <Page size="A4" style={s.page}>
      <Head title="Laporan keuangan" input={input} />
      <View style={{ backgroundColor: "#F4ECDC", borderRadius: 8, padding: 14, marginTop: 18 }}><Text style={{ fontSize: 12.5, lineHeight: 1.5 }}>{clean(one.summary)}</Text></View>
      <Text style={[s.h2, { marginTop: 18 }]}>Perjalanan uang</Text>
      <View style={line}><Text>Uang di awal</Text><Text>{rp(st.opening)}</Text></View>
      <View style={line}><Text>{w.in}</Text><Text style={{ color: C.success }}>{plus(st.income.total)}</Text></View>
      <View style={line}><Text>{w.out}</Text><Text style={{ color: C.brand }}>{plus(-st.expense.total)}</Text></View>
      <View style={line}><Text>{w.other}</Text><Text>{plus(st.other.total)}</Text></View>
      <View style={[line, { backgroundColor: C.paper, fontFamily: "Helvetica-Bold" }]}><Text>{one.current ? "Uang sekarang" : "Uang di akhir"}</Text><Text>{rp(st.closing)}</Text></View>
      {input.cf.closingTracked !== null && <Text style={{ marginTop: 5, fontSize: 9, color: C.muted }}>Dari angka itu, {rp(input.cf.closingTracked)} hanya dicatat karena uangnya dipegang orang lain.</Text>}
      <Text style={[s.h2, { marginTop: 18 }]}>{input.pl ? "Biaya paling banyak" : "Belanja paling banyak"}</Text>
      {!bars.length && <Text style={{ color: C.muted }}>Belum ada pengeluaran di periode ini.</Text>}
      {bars.map((l) => {
        const pct = st.expense.total ? Math.round((l.amount / st.expense.total) * 100) : 0;
        return (
          <View key={l.key} style={{ marginBottom: 8 }} wrap={false}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", fontSize: 10.5, marginBottom: 3 }}><Text>{clean(l.label)}</Text><Text style={{ fontFamily: "Helvetica-Bold" }}>{rp(l.amount)} ({pct}%)</Text></View>
            <View style={{ height: 5, borderRadius: 2.5, backgroundColor: "#F4ECDC" }}><View style={{ height: 5, borderRadius: 2.5, backgroundColor: C.gold, width: `${Math.max(1, Math.min(100, pct))}%` }} /></View>
          </View>
        );
      })}
      {one.attention.length > 0 && (
        <>
          <Text style={[s.h2, { marginTop: 12 }]}>Yang perlu diperhatikan</Text>
          {one.attention.map((x) => <Text key={x} style={{ fontSize: 10.5, marginBottom: 4 }}>• {clean(x)}</Text>)}
        </>
      )}
      <Text style={{ marginTop: 14, paddingTop: 8, borderTopWidth: 0.6, borderTopColor: C.line, color: C.muted, fontSize: 9 }}>{one.checked}</Text>
      <Foot input={input} />
    </Page>
  );
}

function Compare({ c }: { c: NonNullable<FinPdfInput["compare"]> }) {
  const num = { width: 92, textAlign: "right" as const };
  return (
    <View wrap={false}>
      <Text style={[s.h2, { marginTop: 14 }]}>Dibanding periode sebelumnya</Text>
      <View style={s.th}><Text style={{ flex: 1 }}> </Text><Text style={num}>{clean(c.now)}</Text><Text style={num}>{clean(c.before)}</Text><Text style={num}>Selisih</Text></View>
      {c.rows.map((r) => {
        const d = r.now - r.before;
        return (
          <View key={r.label} style={[s.tr, r.bold ? { backgroundColor: C.paper, fontFamily: "Helvetica-Bold" } : {}]}>
            <Text style={{ flex: 1 }}>{r.label}</Text><Text style={num}>{rp(r.now)}</Text><Text style={num}>{rp(r.before)}</Text>
            <Text style={[num, d ? { color: d > 0 === r.good ? C.success : C.danger } : {}]}>{plus(d)}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Neraca({ b, fresh }: { b: Balance; fresh: boolean }) {
  const col = (title: string, list: Line[]) => (
    <View style={{ flex: 1 }}>
      <Text style={[s.sec, { marginTop: 4 }]}>{title}</Text>
      {list.length ? list.map((l, i) => <View key={i} style={s.row}><Text style={{ flex: 1, paddingRight: 6 }}>{clean(l.label)}</Text><Text>{rp(l.amount)}</Text></View>) : <Text style={{ paddingVertical: 3, color: C.muted }}>Tidak ada</Text>}
    </View>
  );
  const foot = (l: string, v: number) => <View style={[s.row, { flex: 1, backgroundColor: C.paper, paddingHorizontal: 4 }]}><Text style={{ fontFamily: "Helvetica-Bold" }}>{l}</Text><Text style={{ fontFamily: "Helvetica-Bold" }}>{rp(v)}</Text></View>;
  return (
    <>
      <Text style={[s.h2, { marginTop: 18 }]} break={fresh}>Posisi keuangan (neraca), per hari ini</Text>
      <View style={{ flexDirection: "row", gap: 18 }}>
        {col("Yang dimiliki (aset)", b.assets)}
        {col("Kewajiban dan milik sendiri", [...b.debts, { label: b.netLabel, amount: b.net }])}
      </View>
      <View style={{ flexDirection: "row", gap: 18, marginTop: 4 }} wrap={false}>
        {foot("Total aset", b.totalAssets)}
        {foot("Total", b.totalDebts + b.net)}
      </View>
      {b.aging.total > 0 && (
        <View wrap={false}>
          <Text style={[s.h2, { marginTop: 16 }]}>Umur piutang</Text>
          <View style={s.th}>{[...b.aging.buckets.map((x) => x.label), "Total"].map((x) => <Text key={x} style={{ flex: 1, textAlign: "right" }}>{x}</Text>)}</View>
          <View style={s.tr}>{[...b.aging.buckets.map((x) => x.amount), b.aging.total].map((x, i) => <Text key={i} style={{ flex: 1, textAlign: "right" }}>{rp(x)}</Text>)}</View>
        </View>
      )}
    </>
  );
}

function FinDoc({ input }: { input: FinPdfInput }) {
  const { cf, pl, kinds, statements, cats: userCats, one, balance, compare } = input;
  const has = (k: string) => kinds.includes(k);
  const outside = pl
    ? ([["gaji diri sendiri", pl.owner], ["modal masuk", pl.capitalIn], ["modal dikembalikan", pl.capitalOut], ["pinjaman usaha diterima", pl.bankIn], ["pinjaman usaha dibayar", pl.bankOut], ["pinjaman dari uang pribadi", pl.loanIn], ["talangan", pl.advanceIn], ["talangan dan pinjaman dikembalikan", pl.advanceOut], ["pindah dana masuk", pl.moveIn], ["pindah dana keluar", pl.moveOut], ["uang lewat diterima", pl.passIn], ["uang lewat diteruskan", pl.passOut], ["cicilan usaha", pl.debt]] as [string, number][]).filter(([, v]) => v)
    : [];
  return (
    <Document title={`Laporan keuangan ${clean(input.scopeLabel)} ${clean(input.periodLabel)}`} author="EClub">
      {has("satu") && one && <One input={input} one={one} />}
      {(has("arus") || has("neraca") || (has("labarugi") && pl)) && (
        <Page size="A4" style={s.page}>
          <Head title="Laporan lengkap" input={input} />
          {has("labarugi") && pl && (
            <>
              <Text style={[s.h2, { marginTop: 16 }]}>Laba rugi</Text>
              <Row l="Pendapatan" v={pl.rev} bold />
              {pl.revenue.map(([k, v]) => <Row key={k} l={catInfo({ wallet: "business", kind: "in", category: k }, userCats).label} v={v} sub />)}
              <Row l="Biaya bahan (HPP)" v={-pl.cogs} bold />
              <Row l="Laba kotor" v={pl.gross} bold />
              <Row l="Biaya operasional" v={-pl.op} bold />
              {pl.opex.map(([k, v]) => <Row key={k} l={catInfo({ wallet: "business", kind: "out", category: k }, userCats).label} v={-v} sub />)}
              <T l="Laba bersih" v={pl.net} />
              {outside.length > 0 && <Text style={{ marginTop: 8, fontSize: 8, color: C.muted }}>Di luar laba rugi: {outside.map(([l, v]) => `${l} ${rp(v)}`).join(", ")}.</Text>}
            </>
          )}
          {compare && (has("labarugi") || has("arus")) && <Compare c={compare} />}
          {has("arus") && (
            <>
              <Text style={[s.h2, { marginTop: 18 }]} minPresenceAhead={80}>Arus kas</Text>
              <Row l="Saldo awal" v={cf.opening} bold />
              <Text style={s.sec}>Kegiatan sehari-hari</Text>
              <Lines list={cf.operating} />
              <Row l="Bersih dari kegiatan sehari-hari" v={cf.opNet} bold tone={cf.opNet < 0 ? C.danger : C.success} />
              {cf.investing.length > 0 && (
                <>
                  <Text style={s.sec}>Investasi & aset</Text>
                  <Lines list={cf.investing} />
                  <Row l="Bersih dari investasi" v={cf.invNet} bold />
                </>
              )}
              <Text style={s.sec}>Pindah dana, uang lewat, modal, talangan & pinjaman</Text>
              <Lines list={cf.financing} />
              <Row l="Bersih dari pendanaan" v={cf.finNet} bold />
              <T l="Saldo akhir" v={cf.closing} />
              {cf.closingTracked !== null && (
                <>
                  <Row l="Dipegang pengelola" v={cf.closing - cf.closingTracked} sub />
                  <Row l="Hanya dicatat (dipegang orang lain)" v={cf.closingTracked} sub />
                </>
              )}
            </>
          )}
          {has("neraca") && balance && <Neraca b={balance} fresh={has("arus")} />}
          <View wrap={false}>
            <Text style={[s.h2, { marginTop: 18 }]}>Catatan atas laporan</Text>
            {["Disusun dari catatan yang dimasukkan ke EClub, dihitung saat uangnya benar-benar masuk atau keluar. Laporan ini belum diaudit.", "Uang lewat adalah uang milik orang lain yang hanya singgah: dicatat sebagai kewajiban, bukan pendapatan dan bukan biaya.", ...(has("neraca") && balance ? balance.notes : []), ...(one ? [one.checked] : [])].map((x) => <Text key={x} style={{ fontSize: 8.5, color: C.muted, marginBottom: 3, lineHeight: 1.4 }}>{clean(x)}</Text>)}
          </View>
          <Foot input={input} />
        </Page>
      )}
      {has("labarugi") && !pl && kinds.length === 1 && (
        <Page size="A4" style={s.page}><Head title="Laba rugi" input={input} /><Text style={{ marginTop: 14, color: C.muted }}>Laba rugi hanya untuk buku usaha.</Text><Foot input={input} /></Page>
      )}
      {has("rekening") &&
        statements.map((st, i) => (
          <Page key={i} size="A4" style={s.page}>
            <Head title="Rekening koran" input={input} />
            <Text style={[s.h2, { marginTop: 12 }]}>{clean(st.pocket)}</Text>
            <View style={s.big}>
              <View style={s.card}><Text style={s.cardL}>Saldo awal</Text><Text style={s.num}>{rp(st.opening)}</Text></View>
              <View style={s.card}><Text style={s.cardL}>Total masuk</Text><Text style={[s.num, { color: C.success }]}>{rp(st.totalIn)}</Text></View>
              <View style={s.card}><Text style={s.cardL}>Total keluar</Text><Text style={[s.num, { color: C.danger }]}>{rp(st.totalOut)}</Text></View>
              <View style={s.card}><Text style={s.cardL}>Saldo akhir</Text><Text style={s.num}>{rp(st.closing)}</Text></View>
            </View>
            <View style={[s.th, { marginTop: 12 }]} fixed>
              <Text style={{ width: 58 }}>Tanggal</Text>
              <Text style={{ flex: 1 }}>Keterangan</Text>
              <Text style={{ width: 70, textAlign: "right" }}>Masuk</Text>
              <Text style={{ width: 70, textAlign: "right" }}>Keluar</Text>
              <Text style={{ width: 78, textAlign: "right" }}>Saldo</Text>
            </View>
            {st.rows.length === 0 && <Text style={{ padding: 8, color: C.muted }}>Tidak ada mutasi pada periode ini.</Text>}
            {st.rows.map((r, j) => (
              <View key={j} style={s.tr} wrap={false}>
                <Text style={{ width: 58 }}>{tgl(r.date)}</Text>
                <Text style={{ flex: 1, paddingRight: 6 }}>{clean(r.desc)}</Text>
                <Text style={{ width: 70, textAlign: "right", color: C.success }}>{r.credit ? rp(r.credit) : ""}</Text>
                <Text style={{ width: 70, textAlign: "right", color: C.danger }}>{r.debit ? rp(r.debit) : ""}</Text>
                <Text style={{ width: 78, textAlign: "right" }}>{rp(r.balance)}</Text>
              </View>
            ))}
            <Foot input={input} />
          </Page>
        ))}
    </Document>
  );
}

export async function financePdf(input: FinPdfInput): Promise<Buffer> {
  return renderToBuffer(<FinDoc input={input} />);
}
