import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createClient } from "@/lib/supabase/server";
import { RESTORE_ORDER, SHOP_TABLES } from "@/lib/backup-spec";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

type Row = Record<string, unknown>;
type Err = { code?: string; message: string; details?: string | null };

/**
 * Pulihkan satu kelompok baris (SQL 108). Memakai login member sendiri, jadi RLS memastikan
 * hanya data milik dia yang bisa masuk. Data yang masih ada tidak ditimpa (on conflict do nothing).
 * Hasil `retry` = baris yang induknya belum ada (dicoba lagi di putaran berikutnya oleh HP).
 *
 * SQL 139: lewat RPC supaya (1) tidak ada notifikasi/momen otomatis yang terkirim ulang, (2) catatan uang
 * lama yang sudah jadi "saldo awal" tidak dipulihkan lagi (saldo tidak dobel), dan (3) data Bisnis
 * (penjualan, mutasi stok, tim, shift, gaji) hanya bisa dipulihkan PEMILIK bisnisnya.
 * Kalau SQL 139 belum dijalankan, kembali ke cara lama (upsert biasa).
 */
export async function POST(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { table?: string; rows?: Row[]; last?: boolean; check?: unknown };
  // Cek orang yang disebut di backup masih punya akun (mention tugas tetap tersambung).
  if (Array.isArray(b.check)) {
    const ids = b.check.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 5000);
    const db = await createClient();
    const { data, error } = await db.rpc("backup_users_exist", { p_ids: ids });
    if (error) return NextResponse.json({ error: "Jalankan SQL 108 dulu." }, { status: 500 });
    return NextResponse.json({ exist: (data as string[] | null) ?? [] });
  }
  if (!b.table || !RESTORE_ORDER.includes(b.table) || !Array.isArray(b.rows) || b.rows.length > 500) return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const db = await createClient();
  const table = b.table;
  let rows = b.rows.filter((r) => r && typeof r === "object" && !Array.isArray(r));
  const dropped = new Set<string>();
  const strip = (list: Row[]) => list.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !dropped.has(k))));
  const missingCol = (e: Err) => e.message.match(/column "?([\w]+)"? (of relation \S+ )?does not exist/)?.[1] ?? e.message.match(/Could not find the '(\w+)' column/)?.[1] ?? null;

  const rpc = SHOP_TABLES.has(table) ? "backup_restore_shop" : "backup_restore_rows";
  let useRpc = true;
  const insert = async (list: Row[]) => {
    if (useRpc) {
      const { data, error } = await db.rpc(rpc, { p_table: table, p_rows: list });
      if (!error) return { ok: true as const, count: Number(data) || 0 };
      // SQL 139 belum dijalankan: pakai cara lama.
      if (error.code === "PGRST202" || error.code === "42883") useRpc = false;
      else return { ok: false as const, error: error as Err };
    }
    for (let i = 0; i < 4; i++) {
      const { error, count } = await db.from(table).upsert(strip(list), { ignoreDuplicates: true, count: "exact" });
      if (!error) return { ok: true as const, count: count ?? 0 };
      const col = missingCol(error);
      if (col && !dropped.has(col)) {
        dropped.add(col); // kolom lama yang sudah tidak ada di aplikasi sekarang
        continue;
      }
      return { ok: false as const, error: error as Err };
    }
    return { ok: false as const, error: { message: "Gagal" } as Err };
  };

  let inserted = 0;
  let skipped = 0;
  const retry: Row[] = [];
  const reasons: string[] = [];
  const all = await insert(rows);
  if (all.ok) inserted += all.count;
  else {
    // Satu per satu, supaya satu baris bermasalah tidak menggagalkan semuanya.
    for (const r of rows) {
      let row = r;
      let res = await insert([row]);
      // Induk belum ada: putaran terakhir kosongkan kolom penghubungnya, sebelumnya coba lagi nanti.
      for (let k = 0; !res.ok && res.error.code === "23503" && k < 3; k++) {
        const col = (res.error.details ?? res.error.message).match(/Key \((\w+)\)/)?.[1];
        if (!b.last) break;
        if (!col || row[col] == null) break;
        row = { ...row, [col]: null };
        res = await insert([row]);
      }
      if (res.ok) inserted += res.count;
      else if (res.error.code === "23503" && !b.last) retry.push(r);
      else {
        skipped++;
        if (reasons.length < 3) reasons.push(res.error.message.slice(0, 140));
      }
    }
  }
  rows = [];
  return NextResponse.json({ inserted, skipped, retry, reasons });
}
