/** Pesanan jadi tugas Aktivitas (SQL 144): bahan isian yang dipakai di Kasir, halaman Pesanan, dan server. */
import { noteLines, partsText, qtyLabel, type OrderItem } from "./shop";

export type OrderForTask = { id: string; code: string; name: string; items: OrderItem[]; note?: string | null; address?: string | null };

/** Satu Aktivitas yang boleh menerima pesanan, lengkap dengan pilihan isiannya. */
export type TaskTarget = {
  id: string;
  name: string;
  icon: string | null;
  kind: string;
  act_type: string | null;
  level_label: string | null;
  /** Aktivitas memakai ACC "hanya tugas tertentu". */
  acc: boolean;
  sections: { id: string; name: string }[];
  people: { id: string; name: string; pending?: boolean }[];
  tasks: { id: string; title: string; section_id: string | null; due: string | null }[];
  templates: { id: string; name: string; items: string[] | null }[];
};

export type OrderTaskInput = {
  ref: string;
  ws: string;
  /** Tugas yang sudah ada. Kosong = buat tugas baru. */
  task?: string;
  section?: string;
  title?: string;
  description?: string;
  assignee?: string;
  helpers?: string[];
  plan?: string;
  due?: string;
  important?: boolean;
  acc?: boolean;
  items: string[];
  template?: string;
};

/** Tugas yang berasal dari satu pesanan. */
export type OrderTaskRow = { task_id: string; workspace_id: string; ws_name: string; title: string; status: "open" | "done" | "closed" | "review"; due_date: string | null; who: string | null; done: number; total: number; member: boolean };
export type TaskOrder = { order_id: string; shop_id: string; shop_name: string; code: string; buyer_name: string; status: string; can_open: boolean };

const cut = (s: string, n = 160) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/** Poin checklist dari isi pesanan. Tiap baris catatan jadi poin sendiri: "Jersey M: Nomor 10, Budi". Sisa barang tanpa catatan tetap ditulis. */
export function orderPoints(items: OrderItem[]): string[] {
  return items
    .filter((i) => !/^ongk(os|ir)\b/i.test(i.name))
    .flatMap((i) => {
      const inside = i.parts?.length ? ` (isi: ${partsText(i.parts)})` : "";
      const notes = noteLines(i.note);
      if (notes.length < 2) return [cut(`${qtyLabel(i.qty)}x ${i.name}${notes[0] ? `: ${notes[0]}` : ""}${inside}`)];
      const rest = i.qty - notes.length;
      return [...notes.map((n) => cut(`${i.name}: ${n}`)), ...(rest > 0 ? [cut(`${qtyLabel(rest)}x ${i.name} (belum ada catatan)`)] : [])];
    });
}

/** Judul bawaan: "Jersey latihan · Budi". */
export function orderTitle(o: OrderForTask): string {
  const real = o.items.filter((i) => !/^ongk(os|ir)\b/i.test(i.name));
  const first = real[0]?.name ?? "Pesanan";
  return cut(`${first}${real.length > 1 ? ` +${real.length - 1} lainnya` : ""} · ${o.name}`, 120);
}

/** Detail tugas. Tanpa harga dan nomor HP: tim cukup tahu pekerjaannya. */
export const orderDetail = (o: OrderForTask) => [`Pesanan #${o.code} · ${o.name}`, o.note ? `Catatan: ${o.note}` : "", o.address ? `Alamat: ${o.address}` : ""].filter(Boolean).join("\n").slice(0, 2000);
