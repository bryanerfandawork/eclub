import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { LOGO_JPG } from "./report-logo";
import { periodLabel, type PaySlip } from "./payroll";

/** Slip gaji PDF (A5 tegak, warna EClub). */
const C = { brand: "#8B2220", gold: "#C6A15B", paper: "#FAF7F5", line: "#ECE5E1", ink: "#2F2A29", muted: "#766D6A", success: "#2F7D5B", danger: "#C2410C" };
const rp = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
const clean = (s: string | null | undefined) => (s ?? "").replace(/[^\u0000-ɏ–—‘-”•…]/g, "").replace(/\s+/g, " ").trim();

const s = StyleSheet.create({
  page: { padding: 28, fontSize: 9.5, color: C.ink, fontFamily: "Helvetica" },
  head: { backgroundColor: C.brand, color: "#FFFFFF", marginTop: -28, marginHorizontal: -28, paddingHorizontal: 28, paddingVertical: 18, flexDirection: "row", alignItems: "center" },
  gold: { height: 3, backgroundColor: C.gold, marginHorizontal: -28 },
  eyebrow: { fontSize: 7.5, letterSpacing: 1.4, color: C.gold, fontFamily: "Helvetica-Bold" },
  h1: { fontSize: 16, fontFamily: "Helvetica-Bold", marginTop: 3 },
  box: { backgroundColor: C.paper, borderRadius: 6, padding: 10, marginTop: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 0.6, borderBottomColor: C.line },
  sec: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 4 },
  total: { flexDirection: "row", justifyContent: "space-between", backgroundColor: C.brand, color: "#FFFFFF", borderRadius: 6, padding: 10, marginTop: 14 },
  foot: { position: "absolute", bottom: 18, left: 28, right: 28, fontSize: 7, color: C.muted, textAlign: "center" },
});

function SlipDoc({ slip, period, shop, paidAt }: { slip: PaySlip; period: string; shop: { name: string; address: string | null }; paidAt: string | null }) {
  const earn = slip.lines.filter((l) => l.kind !== "deduct");
  const ded = slip.lines.filter((l) => l.kind === "deduct");
  return (
    <Document title={`Slip gaji ${clean(slip.name)} ${period}`} author="EClub">
      <Page size="A5" style={s.page}>
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <Text style={s.eyebrow}>SLIP GAJI</Text>
            <Text style={s.h1}>{clean(shop.name)}</Text>
            {shop.address ? <Text style={{ fontSize: 8, opacity: 0.8, marginTop: 2 }}>{clean(shop.address)}</Text> : null}
          </View>
          <Image src={LOGO_JPG} style={{ width: 52, height: 34, borderRadius: 4 }} />
        </View>
        <View style={s.gold} />
        <View style={s.box}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <View>
              <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold" }}>{clean(slip.name)}</Text>
              {slip.position ? <Text style={{ color: C.muted, marginTop: 2 }}>{clean(slip.position)}</Text> : null}
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>Periode {periodLabel(period)}</Text>
              {paidAt ? <Text style={{ color: C.muted, marginTop: 2 }}>Dibayar {new Date(paidAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}</Text> : null}
            </View>
          </View>
        </View>
        <Text style={s.sec}>Pendapatan</Text>
        {earn.map((l, i) => (
          <View key={`e${i}`} style={s.row}><Text>{clean(l.label)}</Text><Text>{rp(l.amount)}</Text></View>
        ))}
        <View style={[s.row, { borderBottomWidth: 0 }]}><Text style={{ fontFamily: "Helvetica-Bold" }}>Total pendapatan</Text><Text style={{ fontFamily: "Helvetica-Bold", color: C.success }}>{rp(slip.gross)}</Text></View>
        {ded.length > 0 && (
          <>
            <Text style={s.sec}>Potongan</Text>
            {ded.map((l, i) => (
              <View key={`d${i}`} style={s.row}><Text>{clean(l.label)}</Text><Text>-{rp(l.amount)}</Text></View>
            ))}
            <View style={[s.row, { borderBottomWidth: 0 }]}><Text style={{ fontFamily: "Helvetica-Bold" }}>Total potongan</Text><Text style={{ fontFamily: "Helvetica-Bold", color: C.danger }}>-{rp(slip.deduct)}</Text></View>
          </>
        )}
        <View style={s.total}><Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11 }}>Gaji bersih diterima</Text><Text style={{ fontFamily: "Helvetica-Bold", fontSize: 13 }}>{rp(slip.net)}</Text></View>
        {slip.note ? <Text style={{ marginTop: 10, color: C.muted }}>Catatan: {clean(slip.note)}</Text> : null}
        <Text style={s.foot}>Dibuat dengan EClub · eclub.co.id · Dokumen ini rahasia, hanya untuk karyawan yang bersangkutan.</Text>
      </Page>
    </Document>
  );
}

export async function slipPdf(p: { slip: PaySlip; period: string; shop: { name: string; address: string | null }; paid_at: string | null }): Promise<Buffer> {
  return renderToBuffer(<SlipDoc slip={p.slip} period={p.period} shop={p.shop} paidAt={p.paid_at} />);
}
