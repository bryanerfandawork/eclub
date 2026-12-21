import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BACKUP_PARTS, tableSpec, type BackupPartKey, type BackupTable } from "./backup-spec";

/**
 * Mengambil data backup satu member (SQL 108).
 * - Backup manual: dipanggil dengan klien login member (RLS ikut menjaga).
 * - Auto backup / hapus data: dipanggil dengan klien service role, tetapi SELALU difilter ke member ini.
 */

const PAGE = 1000;
const CHUNK = 150;

type Db = SupabaseClient;
type Row = Record<string, unknown>;

/** Kolom yang tidak pernah ikut backup (rahasia / tidak berguna). */
const SECRET = new Set(["pin_hash", "refresh_token", "token", "secret", "p256dh", "auth"]);

async function pageAll(build: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<{ rows: Row[]; error: string | null }> {
  const rows: Row[] = [];
  for (let from = 0; from < 200_000; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) return { rows, error: error.message };
    rows.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < PAGE) break;
  }
  return { rows, error: null };
}

function clean(t: BackupTable, rows: Row[]): Row[] {
  const drop = new Set([...(t.skip ?? [])]);
  return rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !drop.has(k) && !SECRET.has(k))));
}

/** Satu sumber data (pemilik atau anak dari induk). Urutan dicoba; bila kolom urut tidak ada, tanpa urutan. */
async function fetchSource(db: Db, t: BackupTable, col: string, ids: string[]): Promise<{ rows: Row[]; error: string | null }> {
  const run = async (order: string | undefined) => {
    if (ids.length <= CHUNK) {
      return pageAll((from, to) => {
        let q = db.from(t.table).select("*").in(col, ids);
        if (order) q = q.order(order, { ascending: true });
        return q.range(from, to);
      });
    }
    const all: Row[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const part = ids.slice(i, i + CHUNK);
      const r = await pageAll((from, to) => {
        let q = db.from(t.table).select("*").in(col, part);
        if (order) q = q.order(order, { ascending: true });
        return q.range(from, to);
      });
      if (r.error) return r;
      all.push(...r.rows);
    }
    return { rows: all, error: null };
  };
  const first = await run(t.order);
  if (first.error && t.order && /column|order/i.test(first.error)) return run(undefined);
  return first;
}

export type Collected = { tables: Record<string, Row[]>; errors: Record<string, string> };

/**
 * Ambil semua tabel di bagian yang dipilih. Data induk diambil dulu supaya anak bisa difilter.
 * `only` = ambil satu tabel saja (dipakai HP per tabel agar respons tidak terlalu besar).
 */
export async function collectBackup(db: Db, uid: string, parts: BackupPartKey[], only?: string): Promise<Collected> {
  const tables: Record<string, Row[]> = {};
  const errors: Record<string, string> = {};
  const idsOf = new Map<string, string[]>();

  /** Id baris induk (mis. semua aktivitas milik member). Diambil sekali. */
  const parentIds = async (parent: string): Promise<string[]> => {
    if (idsOf.has(parent)) return idsOf.get(parent)!;
    if (tables[parent]) {
      const ids = tables[parent].map((r) => String(r.id));
      idsOf.set(parent, ids);
      return ids;
    }
    const spec = tableSpec(parent);
    const own = spec?.by.find((b) => "own" in b) as { own: string } | undefined;
    let ids: string[] = [];
    if (spec && own) {
      const r = await pageAll((from, to) => db.from(parent).select("id").eq(own.own, uid).range(from, to));
      ids = r.rows.map((x) => String(x.id));
    }
    idsOf.set(parent, ids);
    return ids;
  };

  const wanted = BACKUP_PARTS.filter((p) => parts.includes(p.key)).flatMap((p) => p.tables);
  const list = only ? wanted.filter((t) => t.table === only) : wanted;
  for (const t of list) {
    const seen = new Set<string>();
    const out: Row[] = [];
    let err: string | null = null;
    for (const b of t.by) {
      const ids = "own" in b ? [uid] : await parentIds(b.of);
      if (!ids.length) continue;
      const r = await fetchSource(db, t, "own" in b ? b.own : b.in, ids);
      if (r.error) err = r.error;
      for (const row of r.rows) {
        const key = row.id !== undefined ? String(row.id) : JSON.stringify(row);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(row);
      }
    }
    tables[t.table] = clean(t, out);
    if (err && !out.length) errors[t.table] = err;
  }
  return { tables, errors };
}

/** Nama orang yang disebut di data (pemilik, anggota, mention). Hanya nama & username. */
export async function collectNames(db: Db, ids: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const uniq = [...new Set(ids.filter((x) => /^[0-9a-f-]{36}$/i.test(x)))];
  for (let i = 0; i < uniq.length; i += CHUNK) {
    const { data } = await db.from("profiles").select("id, full_name, username").in("id", uniq.slice(i, i + CHUNK));
    for (const p of (data ?? []) as { id: string; full_name: string | null; username: string | null }[]) {
      out[p.id] = [p.full_name, p.username ? `@${p.username}` : null].filter(Boolean).join(" ") || "Member EClub";
    }
  }
  return out;
}
