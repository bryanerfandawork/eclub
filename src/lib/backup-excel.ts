/**
 * Menyusun file Excel backup yang rapi (SQL 108). Jalan di HP/laptop member (backup manual)
 * maupun di server (auto backup), memakai exceljs.
 *
 * Setiap bagian = 1 file Excel: lembar "Ringkasan" (isi & link ke setiap lembar) lalu satu lembar per jenis data.
 * Kolom id diganti nama (aktivitas, kantong, orang, mimpi, ...), tanggal & uang diformat, link bisa diklik.
 */
import type ExcelJS from "exceljs";
import { BACKUP_PARTS, backupWhen, type BackupDump, type BackupPart } from "./backup-spec";
import { catInfo, type TxKind, type Wallet } from "./finance";

const MAROON = "FF8B2220";
const GOLD = "FFF5E6C8";
const ZEBRA = "FFFAF6F2";
const RP = '"Rp"#,##0;[Red]-"Rp"#,##0';

type Row = Record<string, unknown>;

/** Judul kolom dalam bahasa sederhana. Kolom lain: diubah otomatis (snake_case -> Kalimat). */
/** Nama kolom khusus satu tabel (nama yang sama bisa berarti lain di tabel lain). */
const SHEET_LABEL: Record<string, Record<string, string>> = {
  shop_products: { parent_id: "Varian dari", has_variants: "Punya varian", options: "Pilihan varian", ptype: "Jenis produk", variant_values: "Isi varian", variant_on: "Varian dijual", price_max: "Harga tertinggi", compare_price: "Harga awal", section: "Kategori", bundle: "Isi paket" },
};
const LABEL: Record<string, string> = {
  id: "ID",
  title: "Judul",
  name: "Nama",
  description: "Keterangan",
  note: "Catatan",
  body: "Isi",
  amount: "Jumlah",
  category: "Kategori",
  wallet: "Jenis buku",
  to_wallet: "Ke jenis buku",
  kind: "Jenis",
  status: "Status",
  created_at: "Dibuat",
  updated_at: "Diubah",
  tx_date: "Tanggal",
  action_date: "Tanggal",
  log_date: "Tanggal",
  entry_at: "Waktu",
  plan_date: "Rencana tanggal",
  due_date: "Tenggat",
  done: "Selesai",
  done_at: "Selesai pada",
  user_id: "Orang",
  owner_id: "Pemilik",
  assignee_id: "Dikerjakan oleh",
  created_by: "Dibuat oleh",
  helpers: "Dibantu / disebut",
  workspace_id: "Aktivitas",
  child_id: "Aktivitas",
  parent_id: "Aktivitas induk",
  section_id: "Tahapan",
  goal_id: "Target",
  sprint_id: "Sprint",
  task_id: "Tugas",
  repeat_id: "Tugas rutin",
  dream_id: "Mimpi",
  pocket_id: "Kantong",
  to_pocket_id: "Ke kantong",
  book_id: "Buku keuangan",
  shop_id: "Bisnis",
  product_id: "Produk",
  meeting_id: "Rapat",
  agenda_id: "Acara",
  moment_id: "Momen",
  habit_id: "Kebiasaan",
  proof_link: "Bukti (link)",
  proof_url: "Bukti (link)",
  proof_value: "Bukti",
  proof_kind: "Jenis bukti",
  proof_note: "Catatan bukti",
  proof_by: "Bukti diisi oleh",
  proof_at: "Bukti diisi pada",
  target_amount: "Target dana",
  saved_amount: "Terkumpul",
  target_date: "Target tanggal",
  starts_at: "Mulai",
  ends_at: "Selesai",
  archived: "Diarsipkan",
  role: "Peran",
  mood: "Suasana hati",
  pinned: "Disematkan",
  sort: "Urutan",
  is_heading: "Judul grup",
  url: "Link",
  backup_url: "Salinan di Drive Anda",
  reviewed_by: "Di-ACC oleh",
  submitted_by: "Diajukan oleh",
  review_note: "Catatan ACC",
  need_approval: "Perlu ACC",
  important: "Penting",
  approver_id: "Atasan",
  approvers: "Atasan",
  invited_by: "Diundang oleh",
  joined_at: "Bergabung",
  price: "Harga",
  cost: "Modal / HPP",
  stock: "Stok",
  qty: "Jumlah barang",
  total: "Total",
  emoji: "Ikon",
  why: "Alasan",
  source: "Asal catatan",
  detail: "Rincian",
  payer_label: "Dibayar oleh",
  work_seconds: "Lama kerja (detik)",
  with_ids: "Bersama",
  friend_id: "Teman",
  feeling: "Perasaan",
  place_name: "Tempat",
};

/** Nilai kode diganti kata. */
const VALUE: Record<string, Record<string, string>> = {
  wallet: { personal: "Pribadi", business: "Usaha" },
  to_wallet: { personal: "Pribadi", business: "Usaha" },
  kind: { in: "Masuk", out: "Keluar", transfer: "Pindah dana", tugas: "Tugas", keuangan: "Keuangan", lain: "Lainnya", activity: "Aktivitas", project: "Project", company: "Perusahaan" },
  status: { open: "Belum selesai", done: "Selesai", review: "Menunggu ACC", active: "Aktif", pending: "Menunggu", accepted: "Diterima", left: "Keluar", archived: "Diarsipkan", draft: "Draf", closed: "Ditutup", paid: "Lunas", cancelled: "Batal", achieved: "Tercapai" },
  role: { owner: "Pemilik", admin: "Pengelola", member: "Anggota", viewer: "Melihat saja" },
};

/** Kolom yang disembunyikan di Excel (tetap ada di file pemulihan). */
const HIDE_ALWAYS = new Set(["id", "user_id_self", "invite_code", "ext_uid", "lat", "lng", "photo_path", "place_ref", "source_id", "link_id", "delete_requested_at", "review_reminded_at", "late_notified_at", "late_asked_at", "reminded_at", "reminded2_at"]);

const human = (k: string) => {
  const s = k.replace(/_id$/, "").replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const isDateKey = (k: string) => /(_at|_date|^day|_until|_on)$/.test(k) || k === "day";
const isMoney = (k: string) => /(amount|price|cost|total|saldo|balance|salary|gaji|nominal|value_idr|hpp|bonus|deduct|allowance|net_pay|gross)/.test(k) && !/count|qty|percent|pct|rate/.test(k);

/** Cari label untuk sebuah id: judul/nama baris di data mana pun, atau nama orang. */
function buildLookup(dump: BackupDump) {
  const map = new Map<string, string>(Object.entries(dump.names));
  for (const rows of Object.values(dump.tables))
    for (const r of rows) {
      if (!isUuid(r.id)) continue;
      const label = (r.title ?? r.name ?? r.full_name ?? r.body ?? null) as string | null;
      if (label && !map.has(r.id)) map.set(r.id, String(label).slice(0, 80));
    }
  if (dump.user_id && dump.user_name) map.set(dump.user_id, `${dump.user_name} (Anda)`);
  return map;
}

/** Link bukti asli -> salinan di Drive member (bila file bukti ikut di-backup). */
export type LinkMap = Map<string, string>;

function display(k: string, v: unknown, look: Map<string, string>, links: LinkMap, row: Row): { value: ExcelJS.CellValue; link?: string; money?: boolean; date?: boolean } {
  if (v === null || v === undefined || v === "") return { value: null };
  if (typeof v === "boolean") return { value: v ? "Ya" : "Tidak" };
  if (Array.isArray(v)) {
    const parts = v.map((x) => (isUuid(x) ? (look.get(x) ?? "Member lain") : typeof x === "object" ? JSON.stringify(x) : String(x)));
    return { value: parts.join(", ") };
  }
  if (typeof v === "object") return { value: JSON.stringify(v).slice(0, 32000) };
  if (k === "category" && typeof v === "string" && (row.kind === "in" || row.kind === "out" || row.kind === "transfer") && (row.wallet === "personal" || row.wallet === "business")) {
    return { value: catInfo({ wallet: row.wallet as Wallet, kind: row.kind as TxKind, category: v }).label };
  }
  if (VALUE[k] && typeof v === "string" && VALUE[k][v]) return { value: VALUE[k][v] };
  if (isUuid(v) && k !== "id") return { value: look.get(v) ?? "(data lain)" };
  if (typeof v === "string" && /^https?:\/\//.test(v)) {
    const to = links.get(v) ?? v;
    return { value: links.has(v) ? "Buka salinan bukti" : "Buka link", link: to };
  }
  if (typeof v === "number" && isMoney(k)) return { value: v, money: true };
  if (typeof v === "string" && isDateKey(k) && /^\d{4}-\d{2}-\d{2}/.test(v)) {
    if (v.length === 10) return { value: new Date(`${v}T00:00:00Z`), date: true };
    // Tampilkan jam WIB: geser +7 jam, Excel tidak menyimpan zona waktu.
    const d = new Date(v);
    return isNaN(d.getTime()) ? { value: v } : { value: new Date(d.getTime() + 7 * 3600_000), date: true };
  }
  if (typeof v === "string") return { value: v.slice(0, 32000) };
  return { value: v as ExcelJS.CellValue };
}

/** Satu file Excel untuk satu bagian backup. */
export async function buildPartWorkbook(Excel: typeof ExcelJS, part: BackupPart, dump: BackupDump, links: LinkMap): Promise<ArrayBuffer> {
  const wb = new Excel.Workbook();
  wb.creator = "EClub (eclub.co.id)";
  wb.created = new Date(dump.created_at);
  const look = buildLookup(dump);
  const when = backupWhen(dump.created_at);

  // Lembar Ringkasan
  const sum = wb.addWorksheet("Ringkasan", { properties: { tabColor: { argb: MAROON } }, views: [{ showGridLines: false }] });
  sum.columns = [{ width: 4 }, { width: 34 }, { width: 14 }, { width: 50 }];
  sum.mergeCells("B2:D2");
  const t = sum.getCell("B2");
  t.value = `EClub Backup · ${part.title}`;
  t.font = { bold: true, size: 18, color: { argb: "FFFFFFFF" } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MAROON } };
  t.alignment = { vertical: "middle", indent: 1 };
  sum.getRow(2).height = 34;
  sum.getCell("B3").value = `${dump.user_name ?? "Member EClub"} · dibuat ${when}`;
  sum.getCell("B3").font = { color: { argb: "FF666666" } };
  sum.getCell("B4").value = part.desc;
  sum.getCell("B4").font = { italic: true, color: { argb: "FF666666" } };
  const head = sum.getRow(6);
  head.getCell(2).value = "Lembar";
  head.getCell(3).value = "Jumlah baris";
  head.getCell(4).value = "Keterangan";
  [2, 3, 4].forEach((c) => {
    head.getCell(c).font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: MAROON } };
  });
  let r = 7;
  const sheetNames = new Set<string>(["Ringkasan"]);
  const safeName = (s: string) => {
    let n = s.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);
    let i = 2;
    while (sheetNames.has(n)) n = `${s.slice(0, 28)} ${i++}`;
    sheetNames.add(n);
    return n;
  };

  for (const spec of part.tables) {
    const rows = dump.tables[spec.table] ?? [];
    const name = safeName(spec.sheet);
    const line = sum.getRow(r++);
    line.getCell(2).value = rows.length ? { text: name, hyperlink: `#'${name}'!A1` } : name;
    line.getCell(2).font = rows.length ? { color: { argb: "FF1A56DB" }, underline: true } : { color: { argb: "FF999999" } };
    line.getCell(3).value = rows.length;
    line.getCell(4).value = rows.length ? "" : "Belum ada data";
    if (!rows.length) continue;

    const hide = new Set([...(spec.hide ?? [])]);
    const omit = new Set(spec.omit ?? []);
    const keys = [...new Set(rows.flatMap((x) => Object.keys(x)))].filter((k) => !omit.has(k) && !(k === "user_id" && rows.every((x) => x.user_id === dump.user_id)) && !(k === "owner_id" && rows.every((x) => x.owner_id === dump.user_id)));
    // Urutan kolom: judul/nama dulu, lalu kolom lain, id paling kanan.
    const first = ["title", "name", "tx_date", "action_date", "log_date", "entry_at", "amount", "kind", "category", "status", "body", "note"];
    keys.sort((a, b) => {
      const ia = first.indexOf(a);
      const ib = first.indexOf(b);
      if (a === "id") return 1;
      if (b === "id") return -1;
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 3 }] });
    ws.mergeCells(1, 1, 1, Math.max(2, keys.length));
    const title = ws.getCell(1, 1);
    title.value = `${spec.sheet} · ${rows.length} baris · ${when}`;
    title.font = { bold: true, size: 13, color: { argb: MAROON } };
    ws.getCell(2, 1).value = { text: "← Kembali ke Ringkasan", hyperlink: "#'Ringkasan'!A1" };
    ws.getCell(2, 1).font = { color: { argb: "FF1A56DB" }, size: 9 };
    const hr = ws.getRow(3);
    keys.forEach((k, i) => {
      const c = hr.getCell(i + 1);
      c.value = SHEET_LABEL[spec.table]?.[k] ?? LABEL[k] ?? human(k);
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MAROON } };
      c.alignment = { vertical: "middle", wrapText: true };
      c.border = { bottom: { style: "thin", color: { argb: "FF5A1513" } } };
    });
    hr.height = 30;
    const widths = keys.map((k) => Math.min(48, Math.max(10, (LABEL[k] ?? human(k)).length + 2)));
    rows.forEach((row, ri) => {
      const xr = ws.getRow(4 + ri);
      keys.forEach((k, ci) => {
        const d = display(k, row[k], look, links, row);
        const c = xr.getCell(ci + 1);
        c.value = d.link ? { text: String(d.value), hyperlink: d.link } : d.value;
        if (d.link) c.font = { color: { argb: "FF1A56DB" }, underline: true };
        if (d.money) c.numFmt = RP;
        if (d.date) c.numFmt = typeof row[k] === "string" && (row[k] as string).length === 10 ? "dd mmm yyyy" : "dd mmm yyyy hh:mm";
        if (ri % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
        c.alignment = { vertical: "top", wrapText: typeof d.value === "string" && d.value.length > 40 };
        const len = d.date ? 17 : typeof d.value === "string" ? Math.min(d.value.length, 60) : 12;
        widths[ci] = Math.min(48, Math.max(widths[ci], len + 2));
      });
    });
    keys.forEach((k, i) => {
      const col = ws.getColumn(i + 1);
      col.width = widths[i];
      if (HIDE_ALWAYS.has(k) || hide.has(k)) col.hidden = true;
    });
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + rows.length, column: keys.length } };
    // Baris jumlah untuk kolom uang (tidak untuk tabel campuran masuk/keluar).
    const moneyCols = keys.includes("kind") ? [] : keys.map((k, i) => (isMoney(k) && rows.some((x) => typeof x[k] === "number") ? i + 1 : 0)).filter(Boolean);
    if (moneyCols.length && rows.length > 1) {
      const tr = ws.getRow(4 + rows.length);
      tr.getCell(1).value = "Jumlah";
      tr.getCell(1).font = { bold: true };
      for (const c of moneyCols) {
        const L = ws.getColumn(c).letter;
        tr.getCell(c).value = { formula: `SUBTOTAL(9,${L}4:${L}${3 + rows.length})` };
        tr.getCell(c).numFmt = RP;
        tr.getCell(c).font = { bold: true };
        tr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: GOLD } };
      }
    }
  }
  r++;
  sum.getCell(`B${r}`).value = "Cara memulihkan: buka EClub › Profil › Backup & Restore › Pulihkan. File di folder \"Sistem\" dipakai untuk pemulihan, jangan diubah.";
  sum.getCell(`B${r}`).font = { size: 9, color: { argb: "FF666666" } };
  sum.mergeCells(`B${r}:D${r}`);
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/** Bagian yang dipilih saja. */
export const partsIn = (dump: BackupDump) => BACKUP_PARTS.filter((p) => dump.parts.includes(p.key));

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
