/** Papan pengumuman Aktivitas (SQL 123): info untuk tim. Yang perlu dikerjakan = Tugas, yang ada jamnya = Acara. */
export type Notice = {
  id: string;
  workspace_id: string;
  /** Nama aktivitas di atasnya, bila pengumuman ini kiriman dari Aktivitas Induk. */
  from_name: string | null;
  title: string;
  body: string | null;
  link_url: string | null;
  photo_path: string | null;
  /** Tautan sementara ke fotonya (1 jam). */
  photo?: string;
  important: boolean;
  ends_on: string | null;
  audience: "all" | "some";
  include_children: boolean;
  /** Hanya terisi untuk pemilik & Pengelola. */
  targets: string[] | null;
  author: string;
  mine: boolean;
  created_at: string;
  published_at: string;
  edited_at: string | null;
  reminded_at: string | null;
  ended: boolean;
  must_read: boolean;
  read_at: string | null;
  can_edit: boolean;
  can_delete: boolean;
  read_count: number | null;
  total: number | null;
};

/** Hari ini: yang belum saya baca. via = aktivitas saya tempat pengumuman itu dibuka. */
export type MyNotice = {
  id: string;
  via: string;
  ws_name: string;
  title: string;
  body: string | null;
  important: boolean;
  ends_on: string | null;
  has_photo: boolean;
  has_link: boolean;
  published_at: string;
};

export type NoticeReader = { user_id: string; name: string; team: string | null; read_at: string | null };

/** on = bisa menulis, locked = pemilik aktivitas belum Plus, off = SQL 123 belum dijalankan. */
export type NoticeMode = "on" | "locked" | "off";

export const NOTICE_TITLE_MAX = 100;
export const NOTICE_BODY_MAX = 2000;
export const noticeUrl = (ws: string, id: string) => `/tim/${ws}#pengumuman-${id}`;

/** Pilihan cepat "tampil sampai" (jumlah hari dari hari ini). Kosong = sampai dihapus. */
export const NOTICE_SPANS: [label: string, days: number | null][] = [
  ["Hari ini saja", 0],
  ["3 hari", 3],
  ["1 minggu", 7],
  ["1 bulan", 30],
  ["Sampai dihapus", null],
];
