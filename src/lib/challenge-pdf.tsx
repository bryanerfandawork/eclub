import "server-only";
import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { describe, fmtVal, type Challenge } from "./challenge";
import { findings, headline, nextPlans, type Evaluation, type Review, type ReviewAi, type ReviewLog } from "./challenge-review";
import { C, Foot, Head, clean, s, tgl } from "./finance-pdf";

export type ChallengePdfInput = { c: Omit<Challenge, "logs">; e: Evaluation; review: Review; logs: ReviewLog[]; ai: ReviewAi | null; name: string };

const FEEL = ["Berat sekali", "Kurang baik", "Biasa", "Baik", "Sangat baik"];
const STATUS = { active: "Masih berjalan", paused: "Sedang dijeda", done: "Selesai", stopped: "Ditutup" };
const month = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const H = ({ t }: { t: string }) => <Text style={[s.h2, { marginTop: 16 }]} minPresenceAhead={40}>{t}</Text>;
const Li = ({ children }: { children: string }) => (
  <View style={{ flexDirection: "row", marginBottom: 5 }} wrap={false}>
    <Text style={{ width: 12, color: C.gold }}>•</Text>
    <Text style={{ flex: 1 }}>{clean(children)}</Text>
  </View>
);
const Card = ({ l, v }: { l: string; v: string }) => (
  <View style={s.card}>
    <Text style={s.cardL}>{l}</Text>
    <Text style={s.cardV}>{v}</Text>
  </View>
);

/** Laporan satu tantangan (A4): angka, temuan, per bulan, evaluasi sendiri, ulasan AI bila ada, dan catatan. */
function ChallengeDoc({ i }: { i: ChallengePdfInput }) {
  const { c, e, review, ai } = i;
  const input = { scopeLabel: c.title, periodLabel: `${tgl(e.from)} – ${tgl(e.to)}` };
  const notes = i.logs.filter((l) => l.note).slice(0, 60);
  const num = c.kind === "number";
  return (
    <Document title={`Laporan tantangan ${clean(c.title)}`} author="EClub">
      <Page size="A4" style={s.page}>
        <Head title="Laporan tantangan" input={input} />
        <Text style={{ marginTop: 14 }}>
          {clean(i.name)} · {STATUS[c.status]} · {clean(describe(c))}
        </Text>
        {c.promise && <Text style={{ marginTop: 6, color: C.muted }}>“{clean(c.promise)}”</Text>}
        {c.dream && <Text style={{ marginTop: 4, color: C.muted }}>Untuk mimpi: {clean(c.dream)}</Text>}
        <View style={s.big}>
          <Card l="Keteraturan" v={`${e.pct}%`} />
          <Card l="Hari terisi" v={`${e.done}`} />
          <Card l="Hari terlewat" v={`${e.missed}`} />
          <Card l="Terpanjang berturut-turut" v={`${e.best} hari`} />
        </View>
        <H t="Temuan" />
        <Text style={{ marginBottom: 6 }}>{headline(e, c)}</Text>
        {findings(e, c, review).map((f) => <Li key={f.text}>{f.text}</Li>)}

        <H t="Per bulan" />
        <View style={s.th}>
          <Text style={{ flex: 1 }}>Bulan</Text>
          <Text style={{ width: 90, textAlign: "right" }}>Terisi</Text>
          <Text style={{ width: 90, textAlign: "right" }}>Keteraturan</Text>
          {num && <Text style={{ width: 120, textAlign: "right" }}>Jumlah</Text>}
        </View>
        {e.months.map((m) => (
          <View key={m.month} style={s.tr} wrap={false}>
            <Text style={{ flex: 1 }}>{month(m.month)}</Text>
            <Text style={{ width: 90, textAlign: "right" }}>{m.done} dari {m.days} hari</Text>
            <Text style={{ width: 90, textAlign: "right" }}>{Math.round((m.done / m.days) * 100)}%</Text>
            {num && <Text style={{ width: 120, textAlign: "right" }}>{clean(fmtVal(m.total, c.unit))}</Text>}
          </View>
        ))}

        {(review.feel_after || review.impact || review.plan) && (
          <>
            <H t="Evaluasi sendiri" />
            {review.feel_after ? <Li>{`Perasaan: ${c.feel_before ? `${FEEL[c.feel_before - 1]} saat mulai, ` : ""}${FEEL[review.feel_after - 1]} setelah menjalani`}</Li> : null}
            {review.impact ? <Li>{`Yang berubah: ${review.impact}`}</Li> : null}
            {review.plan ? <Li>{`Rencana selanjutnya: ${review.plan}`}</Li> : null}
          </>
        )}

        <H t="Saran langkah berikutnya" />
        {nextPlans(e, c).map((p) => <Li key={p.title}>{`${p.title}. ${p.why}`}</Li>)}

        {ai && (
          <>
            <H t="Ulasan AI" />
            <Text style={{ marginBottom: 6 }}>{clean(ai.ringkasan)}</Text>
            {ai.kuat.map((x) => <Li key={x}>{`Sudah kuat: ${x}`}</Li>)}
            {ai.dijaga.map((x) => <Li key={x}>{`Perlu dijaga: ${x}`}</Li>)}
            {ai.rencana.map((x) => <Li key={x.judul}>{`${x.kapan}: ${x.judul}. ${x.alasan}`}</Li>)}
          </>
        )}

        {notes.length > 0 && (
          <>
            <H t="Catatan perjalanan" />
            {notes.map((l) => (
              <View key={l.log_date} style={s.tr} wrap={false}>
                <Text style={{ width: 70 }}>{tgl(l.log_date)}</Text>
                <Text style={{ width: 70, color: C.muted }}>{l.feel ? FEEL[l.feel - 1] : ""}</Text>
                <Text style={{ flex: 1 }}>{clean(l.note)}</Text>
              </View>
            ))}
          </>
        )}
        <Foot input={input} />
      </Page>
    </Document>
  );
}

export const challengePdf = (i: ChallengePdfInput) => renderToBuffer(<ChallengeDoc i={i} />);
