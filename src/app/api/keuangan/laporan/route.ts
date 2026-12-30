import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { catInfo, setEffect } from "@/lib/finance";
import { buildReport, type Line } from "@/lib/finance-report";
import { getBalance } from "@/lib/finance-balance";
import { onePage, storyWords } from "@/lib/finance-onepage";
import { getAccount, isAdmin } from "@/lib/plans";
import { getCustomCats, getPockets } from "@/lib/finance-server";
import { periodRange } from "@/lib/finance-report";
import { buildStatements } from "@/lib/finance-statement";

export const runtime = "nodejs";

/** Laporan keuangan (arus kas, laba rugi, neraca, daftar transaksi) dalam satu file Excel. Khusus Plus. */
export async function GET(request: Request) {
  const userCats = await getCustomCats();
  const acc = await getAccount();
  if (acc.plan !== "plus" && !isAdmin(acc.role)) return NextResponse.json({ error: "Khusus member Plus" }, { status: 403 });
  const url = new URL(request.url);
  const m = url.searchParams.get("m") ?? "";
  if (!/^\d{4}(-\d{2})?$/.test(m)) return NextResponse.json({ error: "periode" }, { status: 400 });
  const { report: r } = await buildReport(url.searchParams.get("b") ?? "", m);

  const wb = new ExcelJS.Workbook();
  wb.creator = "EClub";
  const RP = '"Rp"#,##0;[Red]-"Rp"#,##0';
  const sheet = (name: string) => {
    const ws = wb.addWorksheet(name);
    ws.columns = [{ width: 46 }, { width: 20 }];
    ws.addRow([`${name} · ${r.scope.label}`]).font = { bold: true, size: 14 };
    ws.addRow([r.label]).font = { color: { argb: "FF666666" } };
    ws.addRow([]);
    return ws;
  };
  const row = (ws: ExcelJS.Worksheet, label: string, v: number | null, bold = false, indent = false) => {
    const x = ws.addRow([indent ? `   ${label}` : label, v]);
    x.getCell(2).numFmt = RP;
    if (bold) x.font = { bold: true };
  };
  const lines = (ws: ExcelJS.Worksheet, list: Line[]) => list.forEach((l) => row(ws, l.label.replace(/^\S+\s/, ""), l.amount, false, true));

  // Ringkasan 1 halaman: angkanya sama dengan layar Keuangan.
  const one = await onePage(r.scope, r.cf, periodRange(m).to);
  const w = storyWords(r.scope);
  const rk = sheet("Ringkasan");
  rk.addRow([one.summary]).getCell(1).alignment = { wrapText: true };
  rk.addRow([]);
  row(rk, "Uang di awal", one.story.opening, true);
  row(rk, w.in, one.story.income.total, true);
  lines(rk, one.story.income.lines);
  row(rk, w.out, -one.story.expense.total, true);
  lines(rk, one.story.expense.lines.map((l) => ({ ...l, amount: -l.amount })));
  row(rk, w.other, one.story.other.total, true);
  lines(rk, one.story.other.lines);
  row(rk, "Uang di akhir", one.story.closing, true);
  rk.addRow([]);
  for (const x of [...one.attention, one.checked]) rk.addRow([x]).getCell(1).alignment = { wrapText: true };

  // Arus kas
  const cf = sheet("Arus Kas");
  row(cf, "Saldo awal", r.cf.opening, true);
  row(cf, "Kegiatan sehari-hari", null, true);
  lines(cf, r.cf.operating);
  row(cf, "Bersih kegiatan sehari-hari", r.cf.opNet, true);
  row(cf, "Investasi & aset", null, true);
  lines(cf, r.cf.investing);
  row(cf, "Bersih investasi", r.cf.invNet, true);
  row(cf, "Pindah dana, uang lewat, modal, talangan & pinjaman", null, true);
  lines(cf, r.cf.financing);
  row(cf, "Bersih pendanaan", r.cf.finNet, true);
  row(cf, "Saldo akhir", r.cf.closing, true);
  if (r.cf.closingTracked !== null) {
    row(cf, "Dipegang pengelola", r.cf.closing - r.cf.closingTracked, false, true);
    row(cf, "Hanya dicatat (dipegang orang lain)", r.cf.closingTracked, false, true);
  }

  // Laba rugi (buku usaha)
  if (r.pl) {
    const ws = sheet("Laba Rugi");
    row(ws, "Pendapatan", r.pl.rev, true);
    r.pl.revenue.forEach(([k, v]) => row(ws, catInfo({ wallet: "business", kind: "in", category: k }, userCats).label, v, false, true));
    row(ws, "Biaya bahan (HPP)", -r.pl.cogs, true);
    row(ws, "Laba kotor", r.pl.gross, true);
    row(ws, "Biaya operasional", -r.pl.op, true);
    r.pl.opex.forEach(([k, v]) => row(ws, catInfo({ wallet: "business", kind: "out", category: k }, userCats).label, -v, false, true));
    row(ws, "Laba bersih", r.pl.net, true);
    ws.addRow([]);
    row(ws, "Di luar laba rugi", null, true);
    row(ws, "Gaji diri sendiri (diambil pemilik)", r.pl.owner, false, true);
    row(ws, "Modal masuk", r.pl.capitalIn, false, true);
    row(ws, "Modal dikembalikan", r.pl.capitalOut, false, true);
    row(ws, "Pinjaman usaha diterima", r.pl.bankIn, false, true);
    row(ws, "Pinjaman usaha dibayar (pokok)", r.pl.bankOut, false, true);
    row(ws, "Pindah dana dari luar usaha", r.pl.moveIn, false, true);
    row(ws, "Pindah dana ke luar usaha", r.pl.moveOut, false, true);
    row(ws, "Cicilan usaha", r.pl.debt, false, true);
    row(ws, "Talangan (belanja usaha pakai uang pribadi)", r.pl.advanceIn, false, true);
    row(ws, "Pinjaman dari uang pribadi", r.pl.loanIn, false, true);
    row(ws, "Talangan & pinjaman dikembalikan", r.pl.advanceOut, false, true);
    row(ws, "Pemasukan diterima di uang pribadi", r.pl.holdOut, false, true);
    row(ws, "Uang usaha disetor", r.pl.holdIn, false, true);
    row(ws, "Uang lewat diterima", r.pl.passIn, false, true);
    row(ws, "Uang lewat diteruskan", r.pl.passOut, false, true);
  }

  // Neraca (posisi hari ini)
  const nr = sheet("Neraca");
  nr.getRow(2).getCell(1).value = "Posisi per hari ini";
  const bal = await getBalance(r.scope);
  const plain = (list: Line[]) => list.forEach((l) => row(nr, l.label.replace(/^\p{Extended_Pictographic}\S*\s/u, ""), l.amount, false, true));
  row(nr, "Aset", null, true);
  plain(bal.assets);
  row(nr, "Total aset", bal.totalAssets, true);
  row(nr, "Kewajiban", null, true);
  plain(bal.debts);
  row(nr, "Total kewajiban", bal.totalDebts, true);
  row(nr, bal.netLabel, bal.net, true);
  row(nr, "Total kewajiban dan milik sendiri", bal.totalDebts + bal.net, true);
  if (bal.aging.total > 0) {
    nr.addRow([]);
    row(nr, "Umur piutang", null, true);
    plain(bal.aging.buckets);
    row(nr, "Total piutang", bal.aging.total, true);
  }
  nr.addRow([]);
  for (const x of [...bal.notes, "Uang lewat adalah milik orang lain, jadi dicatat sebagai kewajiban.", "Disusun dari catatan di EClub. Belum diaudit."]) nr.addRow([x]).getCell(1).alignment = { wrapText: true };

  // Transaksi
  const pname = new Map((await getPockets()).map((p) => [p.id, p.name]));
  const set = new Set(r.scope.ids);
  const tx = wb.addWorksheet("Transaksi");
  tx.columns = [
    { header: "Tanggal", width: 12 },
    { header: "Kategori", width: 28 },
    { header: "Kantong", width: 22 },
    { header: "Masuk/keluar", width: 16 },
    { header: "Keterangan", width: 32 },
    { header: "Catatan", width: 40 },
  ];
  tx.getRow(1).font = { bold: true };
  for (const t of r.cf.txs) {
    const x = tx.addRow([t.tx_date, catInfo(t, userCats).label, t.kind === "transfer" ? `${pname.get(t.pocket_id ?? "") ?? t.payer_label ?? "-"} → ${pname.get(t.to_pocket_id ?? "") ?? (t.category === "titipan" ? t.payer_label : null) ?? "-"}` : t.payer_label ? `${pname.get(t.pocket_id ?? "") ?? ""} (${t.kind === "in" ? "diterima di" : "diambil dari"} ${t.payer_label})` : pname.get(t.pocket_id ?? "") ?? "", setEffect(t, set), t.note ?? "", t.detail ?? ""]);
    x.getCell(4).numFmt = RP;
  }

  // Rekening koran per kantong (saldo berjalan)
  const pr = periodRange(m);
  const sts = await buildStatements(r.scope, pr.from, pr.to);
  for (const st of sts) {
    const ws = wb.addWorksheet(`RK ${st.pocket}`.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
    ws.columns = [{ width: 12 }, { width: 44 }, { width: 18 }, { width: 18 }, { width: 18 }];
    ws.addRow([`Rekening koran · ${st.pocket}`]).font = { bold: true, size: 14 };
    ws.addRow([r.label]).font = { color: { argb: "FF666666" } };
    ws.addRow([]);
    const h = ws.addRow(["Tanggal", "Keterangan", "Masuk", "Keluar", "Saldo"]);
    h.font = { bold: true };
    const o = ws.addRow(["", "Saldo awal", null, null, st.opening]);
    o.getCell(5).numFmt = RP;
    o.font = { bold: true };
    for (const x of st.rows) {
      const rr = ws.addRow([x.date, x.desc, x.credit || null, x.debit || null, x.balance]);
      [3, 4, 5].forEach((c) => (rr.getCell(c).numFmt = RP));
    }
    const e = ws.addRow(["", "Saldo akhir", st.totalIn, st.totalOut, st.closing]);
    [3, 4, 5].forEach((c) => (e.getCell(c).numFmt = RP));
    e.font = { bold: true };
  }

  const buf = await wb.xlsx.writeBuffer();
  const slug = (r.scope.label || "pribadi").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="laporan-keuangan-${slug}-${m}.xlsx"`,
    },
  });
}
