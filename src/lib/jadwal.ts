/** Jadwal dari fitur lain yang ikut tampil di Acara (lihat jadwal-server.ts). Aman dipakai di browser. */
export type Jadwal = {
  id: string;
  kind: "event" | "mentoring" | "shift";
  icon: string;
  title: string;
  note: string;
  starts_at: string;
  ends_at: string;
  href: string;
  /** Shift: sudah masuk. Mentoring: sudah selesai. */
  done: boolean;
};
