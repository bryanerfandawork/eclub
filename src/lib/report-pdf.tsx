import "server-only";
import { Document, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ActivityReport, ReportTask } from "./team-report";
import { LOGO_JPG } from "./report-logo";

/** Laporan Aktivitas versi PDF (A4 tegak, warna EClub: maroon, emas, putih). */

const C = { brand: "#8B2220", deep: "#6B1817", gold: "#C6A15B", goldSoft: "#F4ECDC", paper: "#FAF7F5", line: "#ECE5E1", ink: "#2F2A29", heading: "#2A1D1C", muted: "#766D6A", success: "#2F7D5B", danger: "#C2410C" };
const rp = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
const tgl = (d: string | null) => (d ? new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }) : "-");
// Font bawaan PDF tidak punya emoji: buang karakter di luar Latin supaya tidak jadi kotak kosong.
const clean = (s: string | null | undefined) => (s ?? "").replace(/[^\u0000-ɏ–—‘-”•…]/g, "").replace(/\s+/g, " ").trim();

const TONE = { good: C.success, warn: C.gold, bad: C.danger, brand: C.brand } as const;

const s = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 36, fontSize: 9.5, color: C.ink, fontFamily: "Helvetica", backgroundColor: "#FFFFFF" },
  cover: { backgroundColor: C.brand, marginTop: -36, marginHorizontal: -36, paddingHorizontal: 36, paddingTop: 26, paddingBottom: 24, color: "#FFFFFF" },
  goldBar: { height: 4, backgroundColor: C.gold, marginHorizontal: -36 },
  eyebrow: { fontSize: 8, letterSpacing: 1.6, color: C.gold, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  h1: { fontSize: 22, fontFamily: "Helvetica-Bold", color: "#FFFFFF", marginTop: 6 },
  h2: { fontSize: 12.5, fontFamily: "Helvetica-Bold", color: C.heading },
  sec: { marginTop: 16 },
  secHead: { flexDirection: "row", alignItems: "center", marginBottom: 7 },
  secDot: { width: 4, height: 13, backgroundColor: C.gold, marginRight: 7, borderRadius: 2 },
  kpis: { flexDirection: "row", marginTop: 14, gap: 6 },
  kpi: { flex: 1, backgroundColor: C.paper, borderRadius: 6, paddingVertical: 8, paddingHorizontal: 6, borderTopWidth: 3 },
  kpiN: { fontSize: 17, fontFamily: "Helvetica-Bold" },
  kpiL: { fontSize: 7.5, color: C.muted, marginTop: 2 },
  card: { backgroundColor: C.paper, borderRadius: 6, padding: 10 },
  th: { flexDirection: "row", backgroundColor: C.brand, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 8, paddingVertical: 5, paddingHorizontal: 6, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  tr: { flexDirection: "row", paddingVertical: 4.5, paddingHorizontal: 6, borderBottomWidth: 0.6, borderBottomColor: C.line },
  muted: { color: C.muted },
  barBg: { height: 5, backgroundColor: C.line, borderRadius: 3, marginTop: 3 },
  footer: { position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: C.muted, borderTopWidth: 0.6, borderTopColor: C.line, paddingTop: 6 },
  empty: { color: C.muted, fontStyle: "italic", paddingVertical: 4 },
});

function Bar({ pct, color = C.brand }: { pct: number; color?: string }) {
  return (
    <View style={s.barBg}>
      <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: 5, backgroundColor: color, borderRadius: 3 }} />
    </View>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={s.sec}>
      <View style={s.secHead} minPresenceAhead={60}>
        <View style={s.secDot} />
        <Text style={s.h2}>{title}</Text>
        {note ? <Text style={{ ...s.muted, fontSize: 8, marginLeft: 8 }}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

type Col<T> = { label: string; w: number; get: (r: T) => React.ReactNode; align?: "right" | "left" | "center" };
function Table<T>({ cols, rows, empty, max = 60 }: { cols: Col<T>[]; rows: T[]; empty: string; max?: number }) {
  if (!rows.length) return <Text style={s.empty}>{empty}</Text>;
  return (
    <View>
      <View style={s.th} fixed={false}>
        {cols.map((c) => (
          <Text key={c.label} style={{ width: `${c.w}%`, textAlign: c.align ?? "left" }}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.slice(0, max).map((r, i) => (
        <View key={i} style={{ ...s.tr, backgroundColor: i % 2 ? C.paper : "#FFFFFF" }} wrap={false}>
          {cols.map((c) => (
            <View key={c.label} style={{ width: `${c.w}%`, paddingRight: 4 }}>
              {typeof c.get(r) === "string" || typeof c.get(r) === "number" ? <Text style={{ textAlign: c.align ?? "left" }}>{c.get(r)}</Text> : c.get(r)}
            </View>
          ))}
        </View>
      ))}
      {rows.length > max ? <Text style={{ ...s.muted, fontSize: 8, marginTop: 4 }}>+{rows.length - max} lainnya (lihat aplikasi).</Text> : null}
    </View>
  );
}

const taskCols = (kind: "done" | "late" | "open", level: string): Col<ReportTask>[] => [
  {
    label: "Tugas",
    w: kind === "done" ? 38 : 42,
    get: (t) => (
      <View>
        <Text style={{ fontFamily: "Helvetica-Bold", color: C.heading }}>
          {t.important ? "! " : ""}
          {clean(t.title)}
        </Text>
        {t.items || t.acc || t.time ? <Text style={{ ...s.muted, fontSize: 7.5 }}>{[t.items, t.time && `dikerjakan ${t.time}`, t.acc].filter(Boolean).join(" · ")}</Text> : null}
      </View>
    ),
  },
  { label: "Dikerjakan", w: 20, get: (t) => clean(t.who) },
  { label: level, w: 16, get: (t) => clean(t.area) || "-" },
  ...(kind === "done"
    ? [
        { label: "Selesai", w: 12, get: (t: ReportTask) => tgl(t.date) },
        { label: "Bukti", w: 14, get: (t: ReportTask) => (t.proof ? <Link src={t.proof} style={{ color: C.brand }}>Buka bukti</Link> : t.lateDays ? <Text style={{ color: C.danger }}>telat {t.lateDays} hr</Text> : <Text style={s.muted}>-</Text>) },
      ]
    : [
        { label: "Tenggat", w: 11, get: (t: ReportTask) => tgl(t.due) },
        { label: kind === "late" ? "Terlambat" : "Status", w: 11, get: (t: ReportTask) => (kind === "late" ? <Text style={{ color: C.danger, fontFamily: "Helvetica-Bold" }}>{t.lateDays} hari</Text> : t.acc ?? "Berjalan") },
      ]),
];

function ReportDoc({ r }: { r: ActivityReport }) {
  const skip = new Set(r.skip);
  const show = (k: string) => !skip.has(k);
  const sm = r.summary;
  const kpis: [string, string | number, string][] = [
    ["Progres", `${sm.pct}%`, C.brand],
    ["Selesai", sm.done, C.success],
    ["Berjalan", sm.open, C.heading],
    ["Terlambat", sm.late, C.danger],
    ...(sm.review ? ([["Menunggu ACC", sm.review, C.gold]] as [string, number, string][]) : []),
    ["Tepat waktu", sm.onTime === null ? "-" : `${sm.onTime}%`, C.gold],
  ];
  return (
    <Document title={`${r.period.name} - ${clean(r.ws.name)}`} author="EClub" creator="EClub" producer="EClub">
      <Page size="A4" style={s.page}>
        <View style={s.cover}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Text style={s.eyebrow}>{r.period.name}</Text>
              <Text style={s.h1}>{clean(r.ws.name)}</Text>
              <Text style={{ fontSize: 10.5, marginTop: 4, color: C.goldSoft }}>
                {r.period.label} · {r.ws.kind} · {r.ws.members} anggota
              </Text>
            </View>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- Image react-pdf tidak punya alt */}
            <Image src={LOGO_JPG} style={{ width: 84, height: 55, borderRadius: 6 }} />
          </View>
        </View>
        <View style={s.goldBar} />

        <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
          {r.heroes.map((h) => {
            const col = TONE[h.tone];
            return (
              <View key={h.label} style={{ flex: 1, backgroundColor: C.paper, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 8, borderTopWidth: 4, borderTopColor: col, alignItems: "center" }}>
                <Text style={{ fontSize: 34, fontFamily: "Helvetica-Bold", color: col }}>{h.value}</Text>
                <Text style={{ fontSize: 9.5, fontFamily: "Helvetica-Bold", color: C.heading, marginTop: 2 }}>{h.label}</Text>
                <Text style={{ fontSize: 7.5, color: C.muted, marginTop: 1, textAlign: "center" }}>{h.note}</Text>
              </View>
            );
          })}
        </View>

        <View style={s.kpis}>
          {kpis.map(([l, n, c]) => (
            <View key={l} style={{ ...s.kpi, borderTopColor: c }}>
              <Text style={{ ...s.kpiN, color: c }}>{n}</Text>
              <Text style={s.kpiL}>{l}</Text>
            </View>
          ))}
        </View>

        {r.highlights.length > 0 && (
          <View style={{ ...s.card, marginTop: 12, backgroundColor: C.goldSoft, borderLeftWidth: 3, borderLeftColor: C.gold }}>
            <Text style={{ ...s.eyebrow, color: C.brand, marginBottom: 4 }}>Sorotan periode ini</Text>
            {r.highlights.map((h, i) => (
              <Text key={i} style={{ marginTop: 2 }}>
                •  {clean(h)}
              </Text>
            ))}
          </View>
        )}

        {r.insights.length > 0 && (
          <Section title="Analisa & saran" note={r.trend !== null ? `dibanding periode sebelumnya: ${r.trend >= 0 ? "+" : ""}${r.trend}% tugas selesai` : undefined}>
            {r.insights.map((x, i) => (
              <View key={i} style={{ ...s.card, marginBottom: 5, flexDirection: "row", borderLeftWidth: 4, borderLeftColor: TONE[x.tone] }} wrap={false}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, color: C.heading }}>{clean(x.title)}</Text>
                  <Text style={{ color: C.muted, marginTop: 1 }}>{clean(x.text)}</Text>
                </View>
              </View>
            ))}
          </Section>
        )}

        {show("orang") && (
          <Section title="Kinerja per orang" note="tugas yang dikerjakan atau dibantu">
            <Table
              rows={r.people}
              empty="Belum ada tugas pada periode ini."
              cols={[
                { label: "Nama", w: 30, get: (p) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(p.name)}</Text> },
                { label: "Selesai", w: 11, align: "center", get: (p) => <Text style={{ textAlign: "center", color: C.success, fontFamily: "Helvetica-Bold" }}>{p.done}</Text> },
                { label: "Berjalan", w: 11, align: "center", get: (p) => String(p.open + p.review) },
                { label: "Terlambat", w: 12, align: "center", get: (p) => <Text style={{ textAlign: "center", color: p.late ? C.danger : C.muted }}>{p.late}</Text> },
                { label: "Poin checklist", w: 13, align: "center", get: (p) => String(p.points) },
                {
                  label: "Progres",
                  w: 23,
                  get: (p) => (
                    <View>
                      <Text style={{ fontSize: 8 }}>{p.pct}%</Text>
                      <Bar pct={p.pct} />
                    </View>
                  ),
                },
              ]}
            />
          </Section>
        )}

        {show("bagian") && r.areas.length > 0 && (
          <Section title={`Per ${r.ws.level.toLowerCase()}`}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {r.areas.map((a) => (
                <View key={a.name} style={{ ...s.card, width: "48.8%" }} wrap={false}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ fontFamily: "Helvetica-Bold", color: C.heading, maxWidth: "70%" }}>{clean(a.name)}</Text>
                    <Text style={{ fontFamily: "Helvetica-Bold", color: C.brand }}>{a.pct}%</Text>
                  </View>
                  <Bar pct={a.pct} />
                  <Text style={{ ...s.muted, fontSize: 7.5, marginTop: 3 }}>
                    {a.done} selesai · {a.open} berjalan{a.late ? ` · ${a.late} terlambat` : ""}
                  </Text>
                </View>
              ))}
            </View>
          </Section>
        )}

        {show("target") && r.goals.length > 0 && (
          <Section title="Target bersama">
            {r.goals.map((g) => (
              <View key={g.title} style={{ marginBottom: 7 }} wrap={false}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", color: C.heading }}>
                    {clean(g.title)}
                    {g.achieved ? "  (tercapai)" : ""}
                  </Text>
                  <Text style={s.muted}>
                    {g.target ? `${g.current.toLocaleString("id-ID")} / ${g.target.toLocaleString("id-ID")} ${clean(g.unit)}` : `${g.current.toLocaleString("id-ID")} ${clean(g.unit)}`}
                    {g.due ? ` · tenggat ${tgl(g.due)}` : ""}
                  </Text>
                </View>
                <Bar pct={g.pct} color={g.achieved ? C.success : C.gold} />
              </View>
            ))}
          </Section>
        )}

        {show("jam") && r.work.people.length > 0 && (
          <Section title="Jam kerja & presensi" note={`total ${clean(r.work.total ?? "-")} · dari timer Mulai kerjakan`}>
            <Table
              rows={r.work.people}
              empty=""
              cols={[
                { label: "Nama", w: 34, get: (p) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(p.name)}</Text> },
                { label: "Total jam kerja", w: 22, get: (p) => <Text style={{ fontFamily: "Helvetica-Bold", color: C.success }}>{p.hours}</Text> },
                { label: "Hari kerja", w: 14, align: "center", get: (p) => String(p.days) },
                { label: "Rata-rata/hari", w: 16, align: "center", get: (p) => p.avg },
                { label: "Tugas", w: 14, align: "center", get: (p) => String(p.tasks) },
              ]}
            />
            {r.work.people.some((p) => p.cycles > 0) && (
              <Text style={{ ...s.muted, fontSize: 8, marginTop: 4 }}>Siklus pomodoro: {r.work.people.filter((p) => p.cycles > 0).map((p) => `${clean(p.name)} ${p.cycles}`).join(" · ")}</Text>
            )}
            <Text style={{ ...s.muted, fontSize: 8, marginTop: 8, marginBottom: 4 }}>Presensi harian (jam mulai pertama, selesai terakhir, total kerja tanpa jeda)</Text>
            <Table
              rows={r.work.days}
              empty=""
              max={120}
              cols={[
                { label: "Tanggal", w: 18, get: (d) => d.day.split("-").reverse().join("/") },
                { label: "Nama", w: 30, get: (d) => clean(d.name) },
                { label: "Mulai", w: 12, align: "center", get: (d) => d.first },
                { label: "Selesai", w: 16, align: "center", get: (d) => d.last },
                { label: "Total", w: 14, align: "center", get: (d) => <Text style={{ textAlign: "center", color: d.auto ? C.danger : C.ink }}>{d.total}{d.auto ? " *" : ""}</Text> },
                { label: "Tugas", w: 10, align: "center", get: (d) => String(d.tasks) },
              ]}
            />
            {r.work.days.some((d) => d.auto) && <Text style={{ ...s.muted, fontSize: 7, marginTop: 4 }}>* timer lupa dihentikan, dihitung maksimal 12 jam.</Text>}
          </Section>
        )}

        {show("selesai") && (
          <Section title="Tugas selesai" note={`${r.done.length} tugas`}>
            <Table rows={r.done} cols={taskCols("done", r.ws.level)} empty="Belum ada tugas selesai di periode ini." />
          </Section>
        )}

        {show("telat") && (
          <>
            <Section title="Tugas terlambat" note={r.late.length ? "perlu perhatian" : undefined}>
              <Table rows={r.late} cols={taskCols("late", r.ws.level)} empty="Tidak ada tugas terlambat. Mantap!" />
            </Section>
            {r.open.length > 0 && (
              <Section title="Sedang berjalan" note={`${r.open.length} tugas`}>
                <Table rows={r.open} cols={taskCols("open", r.ws.level)} empty="" max={40} />
              </Section>
            )}
          </>
        )}

        {show("rutin") && r.routines.length > 0 && (
          <Section title="Konsistensi Tugas Rutin">
            <Table
              rows={r.routines}
              empty=""
              cols={[
                { label: "Tugas rutin", w: 30, get: (x) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(x.title)}</Text> },
                { label: "Dikerjakan", w: 18, get: (x) => clean(x.who) },
                { label: "Tepat", w: 9, align: "center", get: (x) => String(x.ontime) },
                { label: "Telat", w: 9, align: "center", get: (x) => String(x.late) },
                { label: "Lewat", w: 9, align: "center", get: (x) => String(x.missed) },
                {
                  label: "Konsisten",
                  w: 25,
                  get: (x) => (
                    <View>
                      <Text style={{ fontSize: 8, color: x.pct >= 80 ? C.success : x.pct >= 50 ? C.heading : C.danger }}>{x.pct}%</Text>
                      <Bar pct={x.pct} color={x.pct >= 80 ? C.success : x.pct >= 50 ? C.gold : C.danger} />
                    </View>
                  ),
                },
              ]}
            />
                      {r.routinePeople.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", color: C.heading, marginBottom: 3 }}>Per orang</Text>
                <Table
                  rows={r.routinePeople}
                  empty=""
                  cols={[
                    { label: "Nama", w: 40, get: (x) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(x.name)}</Text> },
                    { label: "Tepat waktu", w: 15, align: "center", get: (x) => String(x.ontime) },
                    { label: "Terlambat", w: 15, align: "center", get: (x) => String(x.late) },
                    { label: "Terlewat", w: 15, align: "center", get: (x) => <Text style={{ color: x.missed ? C.danger : C.heading }}>{x.missed}</Text> },
                    { label: "Selesai", w: 15, align: "center", get: (x) => `${x.pct}%` },
                  ]}
                />
              </View>
            )}
          </Section>
        )}

        {show("checklist") && r.checklistDetail.length > 0 && (
          <Section title="Rekap checklist per tugas" note={`${r.checklistSum.done}/${r.checklistSum.points} poin tercentang di ${r.checklistSum.tasks} tugas`}>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
              {(
                [
                  ["Tugas ber-checklist", String(r.checklistSum.tasks), C.heading],
                  ["Poin tercentang", `${r.checklistSum.done}/${r.checklistSum.points}`, C.success],
                  ["Poin ber-bukti", String(r.checklistSum.proofs), C.gold],
                ] as const
              ).map(([l, v, c]) => (
                <View key={l} style={{ flex: 1, backgroundColor: C.paper, borderRadius: 6, padding: 8, alignItems: "center", borderTopWidth: 3, borderTopColor: c }}>
                  <Text style={{ fontSize: 24, fontFamily: "Helvetica-Bold", color: c }}>{v}</Text>
                  <Text style={s.kpiL}>{l}</Text>
                </View>
              ))}
            </View>
            {r.checklistDetail.map((c, i) => (
              <View key={i} style={{ marginBottom: 8, borderWidth: 0.6, borderColor: C.line, borderRadius: 6 }}>
                <View style={{ backgroundColor: C.paper, padding: 6, borderTopLeftRadius: 6, borderTopRightRadius: 6 }} wrap={false} minPresenceAhead={50}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ fontFamily: "Helvetica-Bold", color: C.heading, maxWidth: "75%" }}>{clean(c.title)}</Text>
                    <Text style={{ fontFamily: "Helvetica-Bold", color: c.pct >= 100 ? C.success : C.brand }}>{c.done}/{c.total} · {c.pct}%</Text>
                  </View>
                  <Text style={{ ...s.muted, fontSize: 7.5 }}>
                    {clean(c.who)} · {c.status === "done" ? "selesai" : c.status === "review" ? "menunggu ACC" : "berjalan"}
                  </Text>
                  <Bar pct={c.pct} color={c.pct >= 100 ? C.success : C.brand} />
                </View>
                {c.rows.map((it, j) =>
                  it.head ? (
                    <Text key={j} style={{ fontFamily: "Helvetica-Bold", fontSize: 8, color: C.brand, paddingHorizontal: 6, paddingTop: 4 }}>{clean(it.title)}</Text>
                  ) : (
                    <View key={j} style={{ flexDirection: "row", paddingVertical: 2, paddingHorizontal: 6 }} wrap={false}>
                      <Text style={{ width: 12, color: it.done ? C.success : C.muted, fontFamily: "Helvetica-Bold" }}>{it.done ? "v" : "o"}</Text>
                      <Text style={{ flex: 1, color: it.done ? C.ink : C.muted }}>{clean(it.title)}</Text>
                      <Text style={{ width: "34%", fontSize: 7.5, color: C.muted, textAlign: "right" }}>
                        {[it.who && clean(it.who), it.at, it.proof ? "bukti" : null].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                  ),
                )}
              </View>
            ))}
          </Section>
        )}

        {show("bukti") && r.proofs.length > 0 && (
          <Section title="Bukti pekerjaan" note="klik untuk membuka">
            <Table
              rows={r.proofs}
              empty=""
              cols={[
                { label: "Tugas", w: 38, get: (x) => clean(x.title) },
                { label: "Oleh", w: 18, get: (x) => clean(x.who) },
                { label: "Tanggal", w: 12, get: (x) => tgl(x.date) },
                { label: "Bukti", w: 32, get: (x) => (x.link ? <Link src={x.link} style={{ color: C.brand }}>{x.link.replace(/^https?:\/\//, "").slice(0, 38)}</Link> : <Text style={s.muted}>{clean(x.note).slice(0, 60)}</Text>) },
              ]}
            />
          </Section>
        )}

        {show("acara") && r.agenda.length > 0 && (
          <Section title="Acara">
            <Table
              rows={r.agenda}
              empty=""
              cols={[
                { label: "Acara", w: 46, get: (a) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(a.title)}</Text> },
                {
                  label: "Waktu",
                  w: 30,
                  get: (a) => new Date(a.when).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", ...(a.allDay ? {} : { hour: "2-digit", minute: "2-digit" }) }),
                },
                { label: "Tempat", w: 24, get: (a) => clean(a.place) || "-" },
              ]}
            />
          </Section>
        )}

        {show("belum") && r.unfinished.length > 0 && (
          <Section title="Laporan belum selesai" note={`${r.unfinished.length} laporan`}>
            <Table
              rows={r.unfinished}
              empty=""
              cols={[
                { label: "Tugas", w: 26, get: (x) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(x.title)}</Text> },
                { label: "Oleh", w: 14, get: (x) => clean(x.who) },
                { label: "Tanggal", w: 11, get: (x) => tgl(x.date) },
                { label: "Keterangan", w: 31, get: (x) => clean(`${x.text}${x.note ? `. ${x.note}` : ""}${x.items ? ` (checklist ${x.items})` : ""}`) },
                { label: "Keputusan", w: 18, get: (x) => clean(x.decision ?? "") || "-" },
              ]}
            />
          </Section>
        )}

        {show("lanjut") && r.followups.length > 0 && (
          <Section title="Tindak lanjut" note={`${r.followups.filter((x) => x.done).length}/${r.followups.length} beres`}>
            <Table
              rows={r.followups}
              empty=""
              cols={[
                { label: "Tindak lanjut", w: 36, get: (x) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(x.title)}</Text> },
                { label: "Untuk", w: 16, get: (x) => clean(x.who) },
                { label: "Dari tugas", w: 22, get: (x) => clean(x.from) || "-" },
                { label: "Deadline", w: 12, get: (x) => (x.due ? tgl(x.due) : "-") },
                { label: "Status", w: 14, get: (x) => <Text style={{ color: x.done ? C.success : x.late ? C.danger : C.heading }}>{x.done ? `Beres ${x.at ? tgl(x.at) : ""}` : x.late ? "Terlambat" : "Belum"}</Text> },
              ]}
            />
          </Section>
        )}

        {show("rapat") && r.meetings.length > 0 && (
          <Section title="Catatan rapat" note={`${r.meetings.length} rapat`}>
            <Table
              rows={r.meetings}
              empty=""
              cols={[
                { label: "Rapat", w: 30, get: (m) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(m.title)}</Text> },
                { label: "Tanggal", w: 12, get: (m) => tgl(m.date) },
                { label: "Hadir", w: 8, get: (m) => String(m.present) },
                { label: "Keputusan", w: 34, get: (m) => clean(m.decisions.slice(0, 3).join("; ") + (m.decisions.length > 3 ? ` (+${m.decisions.length - 3})` : "")) || "-" },
                { label: "Tindak lanjut", w: 16, get: (m) => (m.actions ? `${m.actionsDone}/${m.actions} selesai` : "-") },
              ]}
            />
          </Section>
        )}

        {show("keuangan") && (r.finance || r.project) && (
          <Section title="Keuangan" note={r.finance ? `${r.finance.kind}: ${clean(r.finance.book)}` : "Project"}>
            {r.finance && (
              <View>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {(
                    [
                      ["Saldo awal", r.finance.opening, C.heading],
                      ["Uang masuk", r.finance.income, C.success],
                      ["Uang keluar", r.finance.expense, C.danger],
                      ["Saldo akhir", r.finance.closing, C.brand],
                    ] as const
                  ).map(([l, v, c]) => (
                    <View key={l} style={{ ...s.kpi, borderTopColor: c }}>
                      <Text style={{ fontSize: 11.5, fontFamily: "Helvetica-Bold", color: c }}>{rp(v)}</Text>
                      <Text style={s.kpiL}>{l}</Text>
                    </View>
                  ))}
                </View>
                {r.finance.pl && (
                  <View style={{ ...s.card, marginTop: 8 }} wrap={false}>
                    <Text style={{ ...s.eyebrow, color: C.brand, marginBottom: 4 }}>Laba rugi</Text>
                    {(
                      [
                        ["Pendapatan", r.finance.pl.rev],
                        ["Biaya bahan (HPP)", -r.finance.pl.cogs],
                        ["Laba kotor", r.finance.pl.gross],
                        ["Biaya operasional", -r.finance.pl.op],
                      ] as const
                    ).map(([l, v]) => (
                      <View key={l} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 }}>
                        <Text>{l}</Text>
                        <Text>{rp(v)}</Text>
                      </View>
                    ))}
                    <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.8, borderTopColor: C.gold, marginTop: 3, paddingTop: 3 }}>
                      <Text style={{ fontFamily: "Helvetica-Bold" }}>Laba bersih</Text>
                      <Text style={{ fontFamily: "Helvetica-Bold", color: r.finance.pl.net >= 0 ? C.success : C.danger }}>{rp(r.finance.pl.net)}</Text>
                    </View>
                  </View>
                )}
                {(r.finance.topIn.length > 0 || r.finance.topOut.length > 0) && (
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                    {(
                      [
                        ["Pemasukan terbesar", r.finance.topIn, C.success],
                        ["Pengeluaran terbesar", r.finance.topOut, C.danger],
                      ] as const
                    ).map(([l, list, c]) => (
                      <View key={l} style={{ flex: 1 }}>
                        <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 3 }}>{l}</Text>
                        {list.length ? (
                          list.map((x) => (
                            <View key={x.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 2, borderBottomWidth: 0.5, borderBottomColor: C.line }}>
                              <Text>{clean(x.label)}</Text>
                              <Text style={{ color: c }}>{rp(x.amount)}</Text>
                            </View>
                          ))
                        ) : (
                          <Text style={s.empty}>Belum ada.</Text>
                        )}
                      </View>
                    ))}
                  </View>
                )}
                <Text style={{ ...s.muted, fontSize: 7.5, marginTop: 4 }}>{r.finance.count} catatan keuangan di periode ini. Rincian lengkap: Keuangan › Laporan di aplikasi EClub.</Text>
              </View>
            )}
            {r.project && (
              <View style={{ ...s.card, marginTop: r.finance ? 8 : 0 }} wrap={false}>
                <Text style={{ ...s.eyebrow, color: C.brand, marginBottom: 4 }}>Keuangan project (keseluruhan)</Text>
                {(
                  [
                    ["Nilai project", r.project.value],
                    ["Sudah dibayar klien", r.project.paid],
                    ["Sisa tagihan", r.project.due],
                    ["Biaya project", r.project.costs],
                    ["Untung bersih", r.project.profit],
                  ] as const
                ).map(([l, v]) => (
                  <View key={l} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 }}>
                    <Text>{l}</Text>
                    <Text style={{ fontFamily: l === "Untung bersih" ? "Helvetica-Bold" : "Helvetica" }}>{rp(v)}</Text>
                  </View>
                ))}
              </View>
            )}
          </Section>
        )}

        {show("bawah") && r.children.length > 0 && (
          <Section title="Tim di bawah" note={`${r.children.length} tim`}>
            <Table
              rows={r.children}
              empty=""
              cols={[
                { label: "Tim", w: 34, get: (c) => <Text style={{ fontFamily: "Helvetica-Bold" }}>{clean(c.name)}</Text> },
                { label: "Anggota", w: 11, align: "center", get: (c) => String(c.members) },
                { label: "Selesai", w: 11, align: "center", get: (c) => String(c.done) },
                { label: "Terlambat", w: 12, align: "center", get: (c) => <Text style={{ textAlign: "center", color: c.late ? C.danger : C.muted }}>{c.late}</Text> },
                {
                  label: "Progres",
                  w: 32,
                  get: (c) => (
                    <View>
                      <Text style={{ fontSize: 8 }}>{c.pct}%</Text>
                      <Bar pct={c.pct} />
                    </View>
                  ),
                },
              ]}
            />
          </Section>
        )}

        <View style={{ ...s.sec, ...s.card }} wrap={false}>
          <Text style={{ fontSize: 8, color: C.muted }}>
            Dibuat oleh {clean(r.by)} lewat EClub pada {r.made} WIB. Data diambil langsung dari Aktivitas &quot;{clean(r.ws.name)}&quot;. Pemilik: {clean(r.ws.owner)}.
          </Text>
        </View>

        <View style={s.footer} fixed>
          <Text>
            EClub · {clean(r.ws.name)} · {r.period.label}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function reportPdf(r: ActivityReport): Promise<Buffer> {
  return renderToBuffer(<ReportDoc r={r} />);
}
