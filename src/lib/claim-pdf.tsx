import "server-only";
import { Document, Link, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { isMinus, type Claim } from "./claim-server";
import { C, Foot, Head, clean, rp, s, tgl } from "./finance-pdf";
import { safeHref } from "./safe-path";

export type ClaimPdfInput = { scopeLabel: string; periodLabel: string; name: string; claim: Claim };

const Sum = ({ l, v }: { l: string; v: number }) => (
  <View style={s.row} wrap={false}>
    <Text>{l}</Text>
    <Text>{rp(v)}</Text>
  </View>
);

/** Rekap klaim (A4): uang pribadi yang dipakai usaha, siap ditagihkan ke pemilik. */
function ClaimDoc({ input }: { input: ClaimPdfInput }) {
  const { claim: c } = input;
  return (
    <Document title={`Rekap klaim ${clean(input.scopeLabel)} ${clean(input.periodLabel)}`} author="EClub">
      <Page size="A4" style={s.page}>
        <Head title="Rekap klaim uang pribadi" input={input} />
        <Text style={{ marginTop: 14 }}>Diajukan oleh: {clean(input.name)}</Text>
        <View style={{ marginTop: 8 }}>
          <Sum l="Belum diganti dari periode sebelumnya" v={c.opening} />
          <Sum l="Talangan (biaya yang dibayar langsung)" v={c.cost} />
          <Sum l="Pinjaman ke usaha" v={c.loan} />
          {c.repaid > 0 && <Sum l="Sudah diganti" v={-c.repaid} />}
          {c.capital > 0 && <Sum l="Dijadikan modal (tidak ditagih)" v={-c.capital} />}
          {c.offset > 0 && <Sum l="Dipotong uang usaha yang dipegang" v={-c.offset} />}
        </View>
        <View style={s.total} wrap={false}>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>Total yang perlu dikembalikan</Text>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12 }}>{rp(c.closing)}</Text>
        </View>
        {c.held !== null && (
          <View style={{ marginTop: 6 }}>
            <Sum l={`Uang ${clean(input.scopeLabel)} yang masih dipegang pengaju`} v={c.held} />
            <Sum l={c.closing >= c.held ? "Selisih yang perlu dikembalikan" : `Sisa uang ${clean(input.scopeLabel)} di pengaju`} v={Math.abs(c.closing - c.held)} />
          </View>
        )}
        <Text style={[s.h2, { marginTop: 18 }]}>Rincian</Text>
        <View style={s.th} fixed>
          <Text style={{ width: 62 }}>Tanggal</Text>
          <Text style={{ flex: 1 }}>Keterangan</Text>
          <Text style={{ width: 120 }}>Jenis</Text>
          <Text style={{ width: 40 }}>Bukti</Text>
          <Text style={{ width: 80, textAlign: "right" }}>Jumlah</Text>
        </View>
        {c.rows.length === 0 && <Text style={{ padding: 8, color: C.muted }}>Tidak ada catatan pada periode ini.</Text>}
        {c.rows.map((r) => {
          const minus = isMinus(r.kind);
          const proof = r.proof ? safeHref(r.proof) : null;
          return (
            <View key={r.id} style={s.tr} wrap={false}>
              <Text style={{ width: 62 }}>{tgl(r.date)}</Text>
              <Text style={{ flex: 1, paddingRight: 6 }}>{clean(r.title)}</Text>
              <Text style={{ width: 120, paddingRight: 6 }}>{clean(r.cat)}</Text>
              <View style={{ width: 40 }}>{proof ? <Link src={proof} style={{ color: C.brand }}>Lihat</Link> : <Text>-</Text>}</View>
              <Text style={{ width: 80, textAlign: "right", color: minus ? C.success : C.ink }}>{rp(minus ? -r.amount : r.amount)}</Text>
            </View>
          );
        })}
        <Text style={{ marginTop: 10, fontSize: 8, color: C.muted }}>
          Belanja yang dibayar dari kas {clean(input.scopeLabel)} pada periode ini: {rp(c.kasOut)}. Tidak ditambahkan ke klaim, karena uang yang dipinjamkan sudah dihitung di atas.
        </Text>
        <Foot input={input} />
      </Page>
    </Document>
  );
}

export const claimPdf = (input: ClaimPdfInput) => renderToBuffer(<ClaimDoc input={input} />);
