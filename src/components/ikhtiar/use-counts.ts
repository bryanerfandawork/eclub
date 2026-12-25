"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dropCount, saveCount } from "@/app/actions/ikhtiar";
import { toast } from "@/components/toast";
import type { Session, Step } from "@/lib/ikhtiar";
import type { PrayerKey } from "@/lib/prayer";

/** dirty = ada hitungan yang belum sampai ke server. */
type Local = Session & { dirty?: boolean; /** Jam server saat terakhir tersimpan. */ saved?: string };
type Store = Record<string, Local>;

const same = (a: Step[], b: Step[]) => a.length === b.length && a.every((s, i) => s.k === b[i].k && s.n === b[i].n);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)));

/** Hitungan HP + hitungan server. Yang lebih banyak dipakai, kecuali selisih kecil karena tombol kurangi satu. */
function merge(server: Session[], local: Store, day: string, at: string): Store {
  const out: Store = {};
  for (const s of server) out[s.id] = s;
  for (const l of Object.values(local)) {
    if (l.slot && l.day !== day) continue;
    const s = out[l.id];
    if (!l.dirty) {
      // Tersimpan sesudah halaman ini dibaca (misalnya kembali lewat tombol Back): yang di HP lebih baru.
      if (l.saved && l.saved > at) {
        out[l.id] = l;
        continue;
      }
      // Sudah pernah tersimpan: server yang benar. Tidak ada di server = selesai atau dihentikan dari HP lain.
      if (!s && l.status === "done" && l.day === day) out[l.id] = l;
      continue;
    }
    if (!s) out[l.id] = l;
    else if (s.status === "open" && same(s.steps, l.steps)) out[l.id] = { ...l, steps: l.steps.map((x, i) => ({ ...x, c: s.steps[i].c - x.c > 3 ? s.steps[i].c : x.c })) };
  }
  return out;
}

/**
 * Semua hitungan Ikhtiar Langit. Setiap ketukan langsung disimpan di HP (tidak hilang walau sinyal putus atau
 * halaman tertutup), lalu dikirim ke akun beberapa detik setelah ketukan terakhir.
 */
export function useCounts({ sessions, uid, ready, day, at }: { sessions: Session[]; uid: string; ready: boolean; day: string; at: string }) {
  const LS = `eclub_ikhtiar_${uid}`;
  const [store, setStore] = useState<Store>(() => Object.fromEntries(sessions.map((s) => [s.id, s])));
  const ref = useRef(store);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const put = useCallback(
    (next: Store) => {
      ref.current = next;
      setStore(next);
      try {
        localStorage.setItem(LS, JSON.stringify(next));
      } catch {}
    },
    [LS],
  );

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!ready) return;
    queue.current = queue.current.then(async () => {
      for (const s of Object.values(ref.current).filter((x) => x.dirty)) {
        const r = await saveCount({ id: s.id, set_key: s.set_key, slot: s.slot, day: s.day, steps: s.steps, done: s.status === "done" }).catch(() => null);
        // Sinyal putus: tetap tersimpan di HP, dikirim lagi nanti.
        if (!r?.ok) continue;
        const cur = ref.current[s.id];
        if (cur && cur.steps === s.steps && cur.status === s.status) put({ ...ref.current, [s.id]: { ...cur, dirty: false, saved: r.at } });
        if (r.points) toast(`+${r.points} poin Taman 🌱`);
      }
    });
  }, [ready, put]);

  useEffect(() => {
    let local: Store = {};
    try {
      local = JSON.parse(localStorage.getItem(LS) ?? "{}") as Store;
    } catch {}
    put(merge(sessions, { ...local, ...Object.fromEntries(Object.entries(ref.current).filter(([, s]) => (s as Local).dirty)) }, day, at));
    if (Object.values(ref.current).some((s) => s.dirty)) flush();
  }, [sessions, day, at, LS, put, flush]);

  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", flush);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", flush);
      flush();
    };
  }, [flush]);

  const list = Object.values(store);
  const find = useCallback((set_key: string, slot: PrayerKey | "") => Object.values(ref.current).find((s) => s.set_key === set_key && s.slot === slot && s.status === "open"), []);

  /** Lanjutkan yang terbuka, atau siapkan hitungan baru. Baru tersimpan setelah ketukan pertama. */
  const open = useCallback(
    (set_key: string, slot: PrayerKey | "", steps: Step[]): Session => {
      const old = find(set_key, slot);
      // Jumlah yang dipilih berubah: hitungan yang sudah ada tetap dibawa.
      if (old && steps.length === 1 && old.steps[0].n !== steps[0].n && old.steps[0].c < steps[0].n) return { ...old, steps: [{ ...steps[0], c: old.steps[0].c }] };
      return old ?? { id: uuid(), set_key, slot, day, steps, status: "open", updated_at: new Date().toISOString() };
    },
    [find, day],
  );

  const update = useCallback(
    (s: Session, steps: Step[]): Session => {
      const done = steps.every((x) => x.c >= x.n);
      const next: Local = { ...s, steps, status: done ? "done" : "open", updated_at: new Date().toISOString(), dirty: true };
      put({ ...ref.current, [s.id]: next });
      if (timer.current) clearTimeout(timer.current);
      if (done) flush();
      else timer.current = setTimeout(flush, 2500);
      return next;
    },
    [put, flush],
  );

  const drop = useCallback(
    async (id: string) => {
      const next = { ...ref.current };
      delete next[id];
      put(next);
      if (ready) await queue.current.then(() => dropCount(id)).catch(() => null);
    },
    [put, ready],
  );

  return { list, open, update, drop, flush };
}
