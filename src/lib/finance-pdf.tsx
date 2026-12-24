import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { LOGO_JPG } from "./report-logo";
import { catInfo, type CustomCat } from "./finance";
import type { CashFlow, Line, PL } from "./finance-report";
import type { Statement } from "./finance-statement";

/** Laporan keuangan PDF (A4): ringkasan, arus kas, laba rugi, rekening koran per kantong. */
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
  kinds: string[]; // ringkas | arus | labarugi | rekening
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

function FinDoc({ input }: { input: FinPdfInput }) {
  const { cf, pl, kinds, statements, cats: userCats } = input;
  const has = (k: string) => kinds.includes(k);
  const income = cf.operating.filter((l) => l.amount > 0).reduce((n, l) => n + l.amount, 0);
  const expense = -cf.operating.filter((l) => l.amount < 0).reduce((n, l) => n + l.amount, 0);
  return (
    <Document title={`Laporan keuangan ${clean(input.scopeLabel)} ${clean(input.periodLabel)}`} author="EClub">
      {(has("ringkas") || has("arus") || has("labarugi")) && (
        <Page size="A4" style={s.page}>
          <Head title="Laporan keuangan" input={input} />
          {has("ringkas") && (
            <>
              <View style={s.big}>
                <View style={s.card}><Text style={s.cardL}>Uang masuk</Text><Text style={[s.cardV, { color: C.success }]}>{rp(income)}</Text></View>
                <View style={s.card}><Text style={s.cardL}>Uang keluar</Text><Text style={[s.cardV, { color: C.danger }]}>{rp(expense)}</Text></View>
                <View style={s.card}><Text style={s.cardL}>{pl ? "Laba bersih" : "Selisih"}</Text><Text style={[s.cardV, { color: (pl ? pl.net : income - expense) < 0 ? C.danger : C.success }]}>{rp(pl ? pl.net : income - expense)}</Text></View>
                <View style={s.card}><Text style={s.cardL}>Saldo akhir</Text><Text style={s.cardV}>{rp(cf.closing)}</Text></View>
              </View>
              {cf.operating.length > 0 && (
                <>
                  <Text style={[s.h2, { marginTop: 16 }]}>Ke mana uang paling banyak mengalir</Text>
                  {[...cf.operating].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 5).map((l) => (
                    <Row key={l.label} l={l.label} v={l.amount} tone={l.amount < 0 ? C.danger : C.success} />
                  ))}
                </>
              )}
            </>
          )}
          {has("arus") && (
            <>
              <Text style={[s.h2, { marginTop: 16 }]}>Laporan arus kas</Text>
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
              <Text style={s.sec}>Pindah dana, modal, talangan & pinjaman</Text>
              <Lines list={cf.financing} />
              <Row l="Bersih dari pendanaan" v={cf.finNet} bold />
              <View style={s.total}><Text style={{ fontFamily: "Helvetica-Bold" }}>Saldo akhir</Text><Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12 }}>{rp(cf.closing)}</Text></View>
              {cf.closingTracked !== null && (
                <>
                  <Row l="Dipegang pengelola" v={cf.closing - cf.closingTracked} sub />
                  <Row l="Hanya dicatat (dipegang orang lain)" v={cf.closingTracked} sub />
                </>
              )}
            </>
          )}
          {has("labarugi") && pl && (
            <>
              <Text style={[s.h2, { marginTop: 18 }]} break={has("arus")}>Laporan laba rugi</Text>
              <Row l="Pendapatan" v={pl.rev} bold />
              {pl.revenue.map(([k, v]) => <Row key={k} l={catInfo({ wallet: "business", kind: "in", category: k }, userCats).label} v={v} sub />)}
              <Row l="Biaya bahan (HPP)" v={-pl.cogs} bold />
              <Row l="Laba kotor" v={pl.gross} bold />
              <Row l="Biaya operasional" v={-pl.op} bold />
              {pl.opex.map(([k, v]) => <Row key={k} l={catInfo({ wallet: "business", kind: "out", category: k }, userCats).label} v={-v} sub />)}
              <View style={s.total}><Text style={{ fontFamily: "Helvetica-Bold" }}>Laba bersih</Text><Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12 }}>{rp(pl.net)}</Text></View>
              <Text style={{ marginTop: 8, fontSize: 8, color: C.muted }}>
                Di luar laba rugi: gaji diri sendiri {rp(pl.owner)}, modal masuk {rp(pl.capitalIn)}{pl.bankIn ? `, pinjaman usaha diterima ${rp(pl.bankIn)}` : ""}{pl.bankOut ? `, pinjaman usaha dibayar ${rp(pl.bankOut)}` : ""}{pl.loanIn ? `, pinjaman dari uang pribadi ${rp(pl.loanIn)}` : ""}{pl.advanceIn ? `, talangan ${rp(pl.advanceIn)}` : ""}{pl.moveIn ? `, pindah dana masuk ${rp(pl.moveIn)}` : ""}{pl.moveOut ? `, pindah dana keluar ${rp(pl.moveOut)}` : ""}, cicilan usaha {rp(pl.debt)}.
              </Text>
            </>
          )}
          {has("labarugi") && !pl && <Text style={{ marginTop: 14, color: C.muted }}>Laba rugi hanya untuk buku usaha.</Text>}
          <Foot input={input} />
        </Page>
      )}
      {has("rekening") &&
        statements.map((st, i) => (
          <Page key={i} size="A4" style={s.page}>
            <Head title="Rekening koran" input={input} />
            <Text style={[s.h2, { marginTop: 12 }]}>{clean(st.pocket)}</Text>
            <View style={s.big}>
              <View style={s.card}><Text style={s.cardL}>Saldo awal</Text><Text style={[s.cardV, { fontSize: 13 }]}>{rp(st.opening)}</Text></View>
              <View style={s.card}><Text style={s.cardL}>Total masuk</Text><Text style={[s.cardV, { fontSize: 13, color: C.success }]}>{rp(st.totalIn)}</Text></View>
              <View style={s.card}><Text style={s.cardL}>Total keluar</Text><Text style={[s.cardV, { fontSize: 13, color: C.danger }]}>{rp(st.totalOut)}</Text></View>
              <View style={s.card}><Text style={s.cardL}>Saldo akhir</Text><Text style={[s.cardV, { fontSize: 13 }]}>{rp(st.closing)}</Text></View>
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
