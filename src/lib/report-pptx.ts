import "server-only";
import PptxGenJS from "pptxgenjs";
import type { ActivityReport, ReportTask } from "./team-report";
import { LOGO_JPG } from "./report-logo";

/** Laporan Aktivitas versi PowerPoint (16:9, warna EClub). Siap dipresentasikan ke atasan. */

const C = { brand: "8B2220", deep: "6B1817", gold: "C6A15B", goldSoft: "F4ECDC", paper: "FAF7F5", line: "ECE5E1", ink: "2F2A29", heading: "2A1D1C", muted: "766D6A", success: "2F7D5B", danger: "C2410C", white: "FFFFFF" };
const FONT = "Calibri";
const rp = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
const tgl = (d: string | null) => (d ? new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }) : "-");
const chunk = <T,>(l: T[], n: number) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

export async function reportPptx(r: ActivityReport): Promise<Buffer> {
  const p = new PptxGenJS();
  p.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
  p.author = "EClub";
  p.company = "EClub";
  p.title = `${r.period.name} - ${r.ws.name}`;
  const skip = new Set(r.skip);
  const show = (k: string) => !skip.has(k);
  const W = 13.33;

  p.defineSlideMaster({
    title: "ISI",
    background: { color: C.white },
    objects: [
      { rect: { x: 0, y: 0, w: W, h: 0.12, fill: { color: C.brand } } },
      { rect: { x: 0, y: 0.12, w: W, h: 0.04, fill: { color: C.gold } } },
      { text: { text: `EClub · ${r.ws.name} · ${r.period.label}`, options: { x: 0.5, y: 7.05, w: 9, h: 0.3, fontSize: 9, color: C.muted, fontFace: FONT } } },
      { image: { data: LOGO_JPG, x: 12.05, y: 6.95, w: 0.8, h: 0.52 } },
    ],
    slideNumber: { x: 11.4, y: 7.05, w: 0.5, h: 0.3, fontSize: 9, color: C.muted, fontFace: FONT },
  });
  const slide = (title: string, sub?: string) => {
    const s = p.addSlide({ masterName: "ISI" });
    s.addShape(p.ShapeType.rect, { x: 0.5, y: 0.5, w: 0.08, h: 0.5, fill: { color: C.gold } });
    s.addText(title, { x: 0.7, y: 0.42, w: 10, h: 0.66, fontSize: 26, bold: true, color: C.heading, fontFace: FONT });
    if (sub) s.addText(sub, { x: 0.7, y: 1.02, w: 11.5, h: 0.4, fontSize: 13, color: C.muted, fontFace: FONT });
    return s;
  };
  const head = (labels: string[]) => labels.map((t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.brand } } }));
  const tableOpts = (colW: number[]) => ({ x: 0.5, y: 1.55, w: W - 1, colW, fontSize: 12, fontFace: FONT, color: C.ink, border: { type: "solid" as const, pt: 0.5, color: C.line }, rowH: 0.36, autoPage: false, valign: "middle" as const });

  // 1. Sampul
  const cover = p.addSlide();
  cover.background = { color: C.brand };
  cover.addShape(p.ShapeType.rect, { x: 0, y: 6.9, w: W, h: 0.6, fill: { color: C.deep } });
  cover.addShape(p.ShapeType.rect, { x: 0.8, y: 2.05, w: 1.2, h: 0.07, fill: { color: C.gold } });
  cover.addImage({ data: LOGO_JPG, x: 0.8, y: 0.6, w: 1.6, h: 1.05 });
  cover.addText(r.period.name.toUpperCase(), { x: 0.8, y: 2.3, w: 11, h: 0.5, fontSize: 16, bold: true, color: C.gold, charSpacing: 4, fontFace: FONT });
  cover.addText(r.ws.name, { x: 0.8, y: 2.85, w: 11.5, h: 1.3, fontSize: 44, bold: true, color: C.white, fontFace: FONT, valign: "top", fit: "shrink" });
  cover.addText(`${r.period.label}  ·  ${r.ws.kind}  ·  ${r.ws.members} anggota`, { x: 0.8, y: 4.3, w: 11.5, h: 0.5, fontSize: 18, color: C.goldSoft, fontFace: FONT });
  cover.addText(`Disusun oleh ${r.by} · ${r.made} WIB`, { x: 0.8, y: 6.95, w: 11, h: 0.5, fontSize: 12, color: C.goldSoft, fontFace: FONT });

  // 2. Ringkasan
  const sm = r.summary;
  const s2 = slide("Ringkasan", r.period.label);
  const kpis: [string, string, string][] = [
    ["Progres", `${sm.pct}%`, C.brand],
    ["Selesai", String(sm.done), C.success],
    ["Berjalan", String(sm.open + sm.review), C.heading],
    ["Terlambat", String(sm.late), C.danger],
    ["Tepat waktu", sm.onTime === null ? "-" : `${sm.onTime}%`, C.gold],
  ];
  const kw = (W - 1 - 0.25 * (kpis.length - 1)) / kpis.length;
  kpis.forEach(([l, n, c], i) => {
    const x = 0.5 + i * (kw + 0.25);
    s2.addShape(p.ShapeType.roundRect, { x, y: 1.6, w: kw, h: 1.55, fill: { color: C.paper }, line: { color: C.line }, rectRadius: 0.08 });
    s2.addShape(p.ShapeType.rect, { x, y: 1.6, w: kw, h: 0.08, fill: { color: c } });
    s2.addText(n, { x, y: 1.8, w: kw, h: 0.8, fontSize: 36, bold: true, color: c, align: "center", fontFace: FONT });
    s2.addText(l, { x, y: 2.6, w: kw, h: 0.4, fontSize: 13, color: C.muted, align: "center", fontFace: FONT });
  });
  if (r.highlights.length) {
    s2.addShape(p.ShapeType.roundRect, { x: 0.5, y: 3.5, w: 7.3, h: 3.2, fill: { color: C.goldSoft }, line: { color: C.gold }, rectRadius: 0.08 });
    s2.addText("Sorotan", { x: 0.75, y: 3.65, w: 6, h: 0.4, fontSize: 14, bold: true, color: C.brand, fontFace: FONT });
    s2.addText(
      r.highlights.map((h) => ({ text: h, options: { bullet: { indent: 18 }, breakLine: true } })),
      { x: 0.75, y: 4.1, w: 6.9, h: 2.5, fontSize: 14, color: C.ink, fontFace: FONT, valign: "top", paraSpaceAfter: 6 },
    );
  }
  const pie = [
    { name: "Status", labels: ["Selesai", "Berjalan", "Terlambat"], values: [sm.done, sm.open + sm.review, sm.late] },
  ];
  if (sm.done + sm.open + sm.late + sm.review > 0)
    s2.addChart(p.ChartType.doughnut, pie, { x: 8.1, y: 3.4, w: 4.7, h: 3.4, holeSize: 58, chartColors: [C.success, C.gold, C.danger], showLegend: true, legendPos: "b", legendFontSize: 11, dataLabelColor: C.white, showPercent: true, dataLabelFontSize: 11 });

  // 3. Per orang
  if (show("orang") && r.people.length) {
    for (const [i, part] of chunk(r.people, 12).entries()) {
      const s = slide(i ? "Kinerja per orang (lanjutan)" : "Kinerja per orang", "Tugas yang dikerjakan atau dibantu");
      if (r.people.length <= 8 && i === 0) {
        s.addChart(
          p.ChartType.bar,
          [
            { name: "Selesai", labels: part.map((x) => x.name), values: part.map((x) => x.done) },
            { name: "Berjalan", labels: part.map((x) => x.name), values: part.map((x) => x.open + x.review) },
            { name: "Terlambat", labels: part.map((x) => x.name), values: part.map((x) => x.late) },
          ],
          { x: 0.5, y: 1.55, w: 6.3, h: 5.2, barDir: "bar", barGrouping: "stacked", chartColors: [C.success, C.gold, C.danger], showLegend: true, legendPos: "b", catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, valGridLine: { color: C.line, size: 0.5 } },
        );
        s.addTable(
          [head(["Nama", "Selesai", "Telat", "%"]), ...part.map((x) => [x.name, String(x.done), String(x.late), `${x.pct}%`].map((t) => ({ text: t })))],
          { ...tableOpts([3.2, 1, 0.9, 0.9]), x: 7.0, w: 6.0 },
        );
      } else {
        s.addTable(
          [head(["Nama", "Selesai", "Berjalan", "Terlambat", "Poin checklist", "Progres"]), ...part.map((x) => [x.name, String(x.done), String(x.open + x.review), String(x.late), String(x.points), `${x.pct}%`].map((t) => ({ text: t })))],
          tableOpts([4.33, 1.5, 1.5, 1.5, 1.8, 1.7]),
        );
      }
    }
  }

  // 4. Per bagian + target
  const areas = show("bagian") ? r.areas : [];
  const goals = show("target") ? r.goals : [];
  if (areas.length || goals.length) {
    const s = slide(areas.length && goals.length ? `Per ${r.ws.level.toLowerCase()} & target` : areas.length ? `Per ${r.ws.level.toLowerCase()}` : "Target bersama");
    const bars = (list: { name: string; pct: number; note: string }[], x: number, w: number, title: string, color: string) => {
      s.addText(title, { x, y: 1.5, w, h: 0.4, fontSize: 15, bold: true, color: C.brand, fontFace: FONT });
      list.slice(0, 9).forEach((a, i) => {
        const y = 2.0 + i * 0.55;
        s.addText(a.name, { x, y, w: w - 1, h: 0.28, fontSize: 12, bold: true, color: C.heading, fontFace: FONT });
        s.addText(`${a.pct}%`, { x: x + w - 1, y, w: 1, h: 0.28, fontSize: 12, bold: true, color, align: "right", fontFace: FONT });
        s.addShape(p.ShapeType.roundRect, { x, y: y + 0.3, w, h: 0.1, fill: { color: C.line }, rectRadius: 0.05 });
        if (a.pct > 0) s.addShape(p.ShapeType.roundRect, { x, y: y + 0.3, w: (w * Math.min(100, a.pct)) / 100, h: 0.1, fill: { color }, rectRadius: 0.05 });
      });
    };
    const both = areas.length && goals.length;
    if (areas.length) bars(areas.map((a) => ({ name: a.name, pct: a.pct, note: "" })), 0.5, both ? 5.9 : 12.3, `Per ${r.ws.level.toLowerCase()}`, C.brand);
    if (goals.length)
      bars(
        goals.map((g) => ({ name: `${g.title}${g.target ? ` (${g.current.toLocaleString("id-ID")}/${g.target.toLocaleString("id-ID")} ${g.unit ?? ""})` : ""}`, pct: g.pct, note: "" })),
        both ? 6.9 : 0.5,
        both ? 5.9 : 12.3,
        "Target bersama",
        C.gold,
      );
  }

  // 5. Tabel-tabel: yang pendek digabung dalam satu slide supaya tidak banyak slide kosong.
  type Cell = { text: string; options?: Record<string, unknown> };
  type Block = { title: string; note?: string; head: string[]; rows: Cell[][]; colW: number[] };
  const ROW = 0.34;
  const pack = (blocks: Block[]) => {
    let s: ReturnType<typeof slide> | null = null;
    let y = 0;
    for (const b of blocks.filter((x) => x.rows.length)) {
      for (const [i, part] of chunk(b.rows, 13).entries()) {
        const need = 0.45 + (part.length + 1) * ROW + 0.2;
        if (!s || y + need > 6.85) {
          s = slide(i ? `${b.title} (lanjutan)` : b.title, b.note);
          y = 1.5;
        } else {
          s.addShape(p.ShapeType.rect, { x: 0.5, y: y + 0.08, w: 0.06, h: 0.3, fill: { color: C.gold } });
          s.addText(`${b.title}${b.note ? `  ·  ${b.note}` : ""}`, { x: 0.65, y, w: 12, h: 0.45, fontSize: 16, bold: true, color: C.heading, fontFace: FONT });
          y += 0.5;
        }
        s.addTable([head(b.head), ...part] as never, { x: 0.5, y, w: W - 1, colW: b.colW, fontSize: 11.5, fontFace: FONT, color: C.ink, border: { type: "solid", pt: 0.5, color: C.line }, rowH: ROW, autoPage: false, valign: "middle" });
        y += (part.length + 1) * ROW + 0.35;
      }
    }
  };
  const taskRows = (list: ReportTask[], kind: "done" | "late" | "open"): Cell[][] =>
    list.slice(0, 52).map((t) => {
      const name = { text: `${t.important ? "❗ " : ""}${t.title}${t.items ? `  ·  ${t.items}` : ""}${t.time ? `  ·  ⏱ ${t.time}` : ""}${t.acc ? `  ·  ${t.acc}` : ""}` };
      const last: Cell =
        kind === "done"
          ? t.proof
            ? { text: "Buka bukti", options: { hyperlink: { url: t.proof }, color: C.brand } }
            : { text: t.lateDays ? `telat ${t.lateDays} hr` : "-", options: { color: t.lateDays ? C.danger : C.muted } }
          : kind === "late"
            ? { text: `${t.lateDays} hari`, options: { color: C.danger, bold: true } }
            : { text: t.acc ?? "Berjalan" };
      return [name, { text: t.who }, { text: t.area ?? "-" }, { text: tgl(kind === "done" ? t.date : t.due) }, last];
    });
  const taskHead = (kind: "done" | "late" | "open") => ["Tugas", "Dikerjakan", r.ws.level, kind === "done" ? "Selesai" : "Tenggat", kind === "done" ? "Bukti" : kind === "late" ? "Terlambat" : "Status"];
  const TW = [5.2, 2.3, 2.0, 1.3, 1.53];
  const blocks: Block[] = [];
  if (show("jam") && r.work.people.length) {
    blocks.push({
      title: "Jam kerja per orang",
      note: r.work.total ? `total ${r.work.total}` : undefined,
      head: ["Nama", "Total jam kerja", "Hari kerja", "Rata-rata/hari", "Tugas"],
      rows: r.work.people.map((x) => [{ text: x.name, options: { bold: true } }, { text: x.hours, options: { bold: true, color: C.success } }, { text: String(x.days) }, { text: x.avg }, { text: String(x.tasks) }]),
      colW: [4.5, 2.6, 1.8, 2.0, 1.43],
    });
    blocks.push({
      title: "Presensi harian",
      note: "mulai pertama · selesai terakhir · total tanpa jeda",
      head: ["Tanggal", "Nama", "Mulai", "Selesai", "Total", "Tugas"],
      rows: r.work.days.slice(0, 120).map((d) => [{ text: d.day.split("-").reverse().join("/") }, { text: d.name }, { text: d.first }, { text: d.last }, { text: d.auto ? `${d.total} *` : d.total, options: d.auto ? { color: C.danger } : {} }, { text: String(d.tasks) }]),
      colW: [1.8, 4.0, 1.5, 2.0, 1.83, 1.2],
    });
  }
  if (show("selesai")) blocks.push({ title: "Tugas selesai", note: `${r.done.length} tugas`, head: taskHead("done"), rows: taskRows(r.done, "done"), colW: TW });
  if (show("telat")) {
    blocks.push({ title: "Tugas terlambat", note: r.late.length ? `${r.late.length} tugas` : undefined, head: taskHead("late"), rows: r.late.length ? taskRows(r.late, "late") : [[{ text: "Tidak ada tugas terlambat. Mantap! 👏", options: { colspan: 5, color: C.success, bold: true } }]], colW: TW });
    blocks.push({ title: "Sedang berjalan", note: `${r.open.length} tugas`, head: taskHead("open"), rows: taskRows(r.open, "open"), colW: TW });
  }
  if (show("rutin"))
    blocks.push({
      title: "Konsistensi Tugas Rutin",
      head: ["Tugas rutin", "Dikerjakan", "Tepat", "Telat", "Lewat", "Konsisten"],
      rows: r.routines.map((x) => [{ text: x.title }, { text: x.who }, { text: String(x.ontime) }, { text: String(x.late) }, { text: String(x.missed) }, { text: `${x.pct}%`, options: { bold: true, color: x.pct >= 80 ? C.success : x.pct >= 50 ? C.heading : C.danger } }]),
      colW: [4.6, 2.6, 1.1, 1.1, 1.1, 1.83],
    });
  if (show("rutin") && r.routinePeople.length)
    blocks.push({
      title: "Tugas Rutin per Orang",
      note: "Tepat waktu · selesai terlambat · terlewat",
      head: ["Nama", "Tepat waktu", "Terlambat", "Terlewat", "Selesai"],
      rows: r.routinePeople.map((x) => [{ text: x.name }, { text: String(x.ontime) }, { text: String(x.late) }, { text: String(x.missed), options: x.missed ? { bold: true, color: C.danger } : undefined }, { text: `${x.pct}%` }]),
      colW: [4.73, 2, 2, 2, 1.6],
    });
  if (show("checklist"))
    blocks.push({
      title: "Checklist",
      note: `${r.summary.pointsDone} poin dicentang`,
      head: ["Tugas", "Dikerjakan", "Poin", "Status"],
      rows: r.checklist.map((x) => [x.title, x.who, `${x.done}/${x.total}`, x.status === "done" ? "Selesai" : x.status === "review" ? "Menunggu ACC" : "Berjalan"].map((t) => ({ text: t }))),
      colW: [6, 3, 1.5, 1.83],
    });
  if (show("bukti"))
    blocks.push({
      title: "Bukti pekerjaan",
      note: "klik link untuk membuka",
      head: ["Tugas", "Oleh", "Tanggal", "Bukti"],
      rows: r.proofs.map((x) => [{ text: x.title }, { text: x.who }, { text: tgl(x.date) }, x.link ? { text: x.link.replace(/^https?:\/\//, "").slice(0, 40), options: { hyperlink: { url: x.link }, color: C.brand } } : { text: (x.note ?? "").slice(0, 60) }]),
      colW: [4.5, 2.2, 1.4, 4.23],
    });
  if (show("acara"))
    blocks.push({
      title: "Acara",
      head: ["Acara", "Waktu", "Tempat"],
      rows: r.agenda.map((a) => [a.title, new Date(a.when).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", ...(a.allDay ? {} : { hour: "2-digit", minute: "2-digit" }) }), a.place ?? "-"].map((t) => ({ text: t }))),
      colW: [6, 3.3, 3.03],
    });
  if (show("rapat") && r.meetings.length)
    blocks.push({
      title: "Catatan rapat",
      note: `${r.meetings.length} rapat`,
      head: ["Rapat", "Tanggal", "Hadir", "Keputusan", "Tindak lanjut"],
      rows: r.meetings.map((m) => [m.title, tgl(m.date), String(m.present), m.decisions.slice(0, 3).join("; ") + (m.decisions.length > 3 ? ` (+${m.decisions.length - 3})` : "") || "-", m.actions ? `${m.actionsDone}/${m.actions} selesai` : "-"].map((t) => ({ text: t }))),
      colW: [3, 1.5, 1, 4.83, 2],
    });
  pack(blocks);

  // 8. Keuangan
  if (show("keuangan") && (r.finance || r.project)) {
    const s = slide("Keuangan", r.finance ? `${r.finance.kind}: ${r.finance.book}` : "Project");
    if (r.finance) {
      const f = r.finance;
      const tiles: [string, number, string][] = [
        ["Saldo awal", f.opening, C.heading],
        ["Uang masuk", f.income, C.success],
        ["Uang keluar", f.expense, C.danger],
        ["Saldo akhir", f.closing, C.brand],
      ];
      const tw = (W - 1 - 0.25 * 3) / 4;
      tiles.forEach(([l, v, c], i) => {
        const x = 0.5 + i * (tw + 0.25);
        s.addShape(p.ShapeType.roundRect, { x, y: 1.55, w: tw, h: 1.1, fill: { color: C.paper }, line: { color: C.line }, rectRadius: 0.08 });
        s.addShape(p.ShapeType.rect, { x, y: 1.55, w: tw, h: 0.07, fill: { color: c } });
        s.addText(rp(v), { x, y: 1.7, w: tw, h: 0.55, fontSize: 20, bold: true, color: c, align: "center", fontFace: FONT, fit: "shrink" });
        s.addText(l, { x, y: 2.22, w: tw, h: 0.35, fontSize: 12, color: C.muted, align: "center", fontFace: FONT });
      });
      const rows: [string, number, boolean][] = f.pl
        ? [
            ["Pendapatan", f.pl.rev, false],
            ["Modal bahan (HPP)", -f.pl.cogs, false],
            ["Laba kotor", f.pl.gross, true],
            ["Biaya operasional", -f.pl.op, false],
            ["Laba bersih", f.pl.net, true],
          ]
        : [];
      if (rows.length)
        s.addTable(
          [head(["Laba rugi", "Jumlah"]), ...rows.map(([l, v, b]) => [{ text: l, options: { bold: b } }, { text: rp(v), options: { bold: b, align: "right" as const, color: l === "Laba bersih" ? (v >= 0 ? C.success : C.danger) : C.ink } }])],
          { ...tableOpts([3.6, 2.2]), y: 3.0, w: 5.8 },
        );
      const outs = f.topOut.slice(0, 6);
      if (outs.length)
        s.addChart(p.ChartType.bar, [{ name: "Pengeluaran", labels: outs.map((x) => x.label), values: outs.map((x) => x.amount) }], {
          x: rows.length ? 6.6 : 0.5,
          y: 2.9,
          w: rows.length ? 6.2 : 12.3,
          h: 3.9,
          barDir: "bar",
          chartColors: [C.brand],
          showTitle: true,
          title: "Pengeluaran terbesar",
          titleFontSize: 13,
          titleColor: C.heading,
          catAxisLabelFontSize: 11,
          valAxisHidden: true,
          valGridLine: { style: "none" },
          showValue: true,
          dataLabelFormatCode: "#,##0",
          dataLabelFontSize: 10,
        });
    }
    if (r.project) {
      const pr = r.project;
      s.addTable(
        [
          head(["Keuangan project", "Jumlah"]),
          ...(
            [
              ["Nilai project", pr.value],
              ["Sudah dibayar klien", pr.paid],
              ["Sisa tagihan", pr.due],
              ["Biaya project", pr.costs],
              ["Untung bersih", pr.profit],
            ] as const
          ).map(([l, v]) => [{ text: l }, { text: rp(v), options: { align: "right" as const } }]),
        ],
        { ...tableOpts([3.6, 2.2]), y: r.finance ? 5.0 : 1.6, w: 5.8 },
      );
    }
  }

  // 9. Tim di bawah
  if (show("bawah") && r.children.length) {
    const s = slide("Tim di bawah", `${r.children.length} tim`);
    s.addChart(p.ChartType.bar, [{ name: "Progres %", labels: r.children.slice(0, 10).map((c) => c.name), values: r.children.slice(0, 10).map((c) => c.pct) }], {
      x: 0.5,
      y: 1.55,
      w: 6.0,
      h: 5.2,
      barDir: "bar",
      chartColors: [C.gold],
      valAxisMaxVal: 100,
      showValue: true,
      dataLabelFontSize: 10,
      catAxisLabelFontSize: 11,
      valGridLine: { color: C.line, size: 0.5 },
    });
    s.addTable([head(["Tim", "Selesai", "Telat", "%"]), ...r.children.slice(0, 12).map((c) => [{ text: c.name }, { text: String(c.done) }, { text: String(c.late), options: { color: c.late ? C.danger : C.muted } }, { text: `${c.pct}%` }])], { ...tableOpts([3.2, 1, 0.9, 0.9]), x: 6.8, w: 6.0 });
  }

  // Penutup
  const end = p.addSlide();
  end.background = { color: C.brand };
  end.addImage({ data: LOGO_JPG, x: (W - 2.4) / 2, y: 2.1, w: 2.4, h: 1.58 });
  end.addText("Terima kasih", { x: 0, y: 3.9, w: W, h: 0.8, fontSize: 32, bold: true, color: C.white, align: "center", fontFace: FONT });
  end.addText(`Laporan dibuat otomatis dari Aktivitas "${r.ws.name}" di EClub`, { x: 0, y: 4.7, w: W, h: 0.5, fontSize: 14, color: C.goldSoft, align: "center", fontFace: FONT });

  const out = (await p.write({ outputType: "nodebuffer" })) as Buffer;
  return out;
}
