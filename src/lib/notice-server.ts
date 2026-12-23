import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { notifyMember } from "./member-notify";
import type { MyNotice, Notice, NoticeMode } from "./notice";

/** Isi papan satu aktivitas + boleh tidaknya menulis. Foto dibuka lewat tautan sementara. */
export async function getNoticeBoard(ws: string, manage: boolean): Promise<{ mode: NoticeMode; list: Notice[] }> {
  if (isDemoMode) return { mode: "off", list: [] };
  const supabase = await createClient();
  const [{ data, error }, ok] = await Promise.all([supabase.rpc("ws_notice_board", { p_ws: ws }), manage ? supabase.rpc("ws_notice_ok", { p_ws: ws }) : Promise.resolve({ data: false })]);
  if (error) return { mode: "off", list: [] };
  const list = (data ?? []) as Notice[];
  const paths = list.filter((n) => n.photo_path && !n.ended).map((n) => n.photo_path!);
  if (paths.length) {
    const { data: urls } = await supabase.storage.from("pengumuman").createSignedUrls(paths, 3600);
    const map = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
    for (const n of list) if (n.photo_path) n.photo = map.get(n.photo_path) || undefined;
  }
  return { mode: ok.data ? "on" : "locked", list };
}

/** Pengumuman yang belum saya baca, dari semua aktivitas (Hari ini & daftar Aktivitas). */
export const getMyNotices = cache(async (): Promise<MyNotice[]> => {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_my_notices");
  return error ? [] : ((data ?? []) as MyNotice[]);
});

/**
 * Pengingat harian (api/cron/daily) untuk pengumuman Penting yang belum dibaca. Bertahap:
 * hari ke-1 lonceng + HP, hari ke-3 ditambah email, dan WhatsApp bagi yang mengizinkan. Setelah itu berhenti.
 */
export async function sendNoticeReminders(admin: SupabaseClient): Promise<number> {
  type Due = { notice_id: string; title: string; ws_name: string; user_id: string; url: string; day: number; wa: boolean };
  const { data, error } = await admin.rpc("ws_notice_due");
  if (error) return 0; // SQL 123 belum dijalankan
  const list = (data ?? []) as Due[];
  let n = 0;
  for (let i = 0; i < list.length; i += 10) {
    const res = await Promise.all(
      list.slice(i, i + 10).map((d) =>
        notifyMember(admin, d.user_id, {
          key: "pengumuman",
          ref: `${d.notice_id}:${d.day}`,
          title: `📣 ${d.title}`,
          body: `Pengumuman penting di ${d.ws_name} belum Anda baca. Buka sebentar, lalu tekan Sudah baca.`,
          url: d.url,
          cta: "Baca pengumuman",
          channels: ["bell", "push", ...(d.day >= 3 ? (["email"] as const) : []), ...(d.day >= 3 && d.wa ? (["wa"] as const) : [])],
        }).catch(() => false),
      ),
    );
    n += res.filter(Boolean).length;
  }
  return n;
}
