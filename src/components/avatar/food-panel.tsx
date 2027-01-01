"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, Plus } from "lucide-react";
import { tickPlan } from "@/app/actions/feed";
import { addDaily } from "@/app/actions/growth";
import { addHabit } from "@/app/actions/habits";
import { useActionState } from "@/lib/action-state";
import { Info } from "@/components/info";
import { SubmitButton } from "@/components/submit-button";
import { cheerToast, toast } from "@/components/toast";
import { passGeo } from "@/lib/geo-client";
import { FormMessage } from "@/components/ui";
import type { FoodKey } from "@/lib/avatar";
import type { FoodPlan, PlanItem } from "@/lib/feed-plan";

const EMPTY: Record<FoodKey, string> = {
  rencana: "Belum ada tugas untuk hari ini. Tulis satu dulu, lalu selesaikan.",
  kebiasaan: "Belum ada kebiasaan. Tulis satu yang ingin kamu lakukan setiap hari.",
  syukur: "",
  uang: "",
};
const MORE: Record<FoodKey, { href: string; label: string }[]> = {
  rencana: [{ href: "/today#rencana", label: "Buka Hari ini" }, { href: "/tim", label: "Buka Aktivitas" }],
  kebiasaan: [{ href: "/tantangan", label: "Mulai tantangan" }, { href: "/amalan", label: "Buka Ikhtiar Langit" }],
  syukur: [],
  uang: [],
};

/** Tambah langsung dari Taman. Batas paket diperiksa di server, sama dengan form aslinya. */
function QuickForm({ kind }: { kind: "rencana" | "kebiasaan" }) {
  const habit = kind === "kebiasaan";
  const [state, action] = useActionState(habit ? addHabit : addDaily, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state?.message) return;
    ref.current?.reset();
    toast(habit ? "Kebiasaan ditambahkan ✓" : "Tugas ditambahkan ✓");
  }, [state, habit]);
  return (
    <form ref={ref} action={action} className="mt-3 border-t border-line pt-3">
      <p className="text-sm font-bold text-heading">
        {habit ? "Tambah kebiasaan" : "Tambah tugas"}
        {habit && (
          <Info title="Kebiasaan, tantangan, atau Ikhtiar Langit?">
            <span className="block"><b>Kebiasaan</b>: hal kecil yang kamu lakukan setiap hari, tanpa batas waktu. Contoh: minum air putih, jalan pagi.</span>
            <span className="mt-2 block"><b>Tantangan</b>: ada target dan lamanya. Contoh: 40 hari membaca buku, lalu ada evaluasinya.</span>
            <span className="mt-2 block"><b>Ikhtiar Langit</b>: doa dan amalan sesuai agama yang kamu pilih.</span>
            <span className="mt-2 block">Semuanya masuk ke daftar ini. Pilih satu tempat saja untuk hal yang sama, supaya tidak dobel.</span>
          </Info>
        )}
      </p>
      <div className="mt-1.5 flex gap-2">
        <input name={habit ? "name" : "title"} className="input min-w-0 flex-1" placeholder={habit ? "Misalnya: Jalan pagi" : "Tugas hari ini…"} aria-label={habit ? "Kebiasaan baru" : "Tugas baru"} maxLength={habit ? 60 : 160} required />
        <SubmitButton className="btn-primary shrink-0 px-3" pendingText="">
          <Plus className="h-5 w-5" />
          <span className="sr-only">Tambah</span>
        </SubmitButton>
      </div>
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

/** Isi sebelum dicentang, supaya salah ketuk bisa dikembalikan seperti semula (sebagian waktu atau sebagian angka). */
const before = new Map<string, { slots?: string[]; value?: number }>();

/** Ketuk tulisannya = tercentang, ketuk lagi = batal. Rinciannya lewat tombol Lihat (Ridha, 1 Jan 2027). */
function Row({ i, tick }: { i: PlanItem; tick: (i: PlanItem, on: boolean, slots?: string[]) => void }) {
  const t = i.tick;
  const note = [i.note, !i.done && t?.hint].filter(Boolean).join(" · ");
  const body = (
    <>
      {i.done ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" aria-hidden /> : <Circle className="h-6 w-6 shrink-0 text-muted" aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className={`block text-sm break-words ${i.done ? "text-muted line-through" : "font-semibold text-ink"}`}>{i.title}</span>
        {note && <span className="block text-xs break-words text-muted">{note}</span>}
      </span>
    </>
  );
  if (!t)
    return (
      <li>
        <Link href={i.href} className="flex min-h-12 items-center gap-2.5 py-2" aria-label={`${i.title}, ${i.done ? "sudah" : "belum"}. Buka`}>
          {body}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </Link>
      </li>
    );
  const on = t.on ?? [];
  return (
    <li>
      <div className="flex items-center gap-1">
        <button type="button" data-no-busy role="checkbox" aria-checked={i.done} onClick={() => tick(i, !i.done)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 py-2 text-left active:opacity-70">
          {body}
        </button>
        <Link href={i.href} aria-label={`Lihat ${i.title} selengkapnya`} className="flex min-h-11 shrink-0 items-center gap-0.5 pl-2 text-xs font-semibold text-brand">
          Lihat <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {t.parts && (
        <div className="flex flex-wrap gap-1.5 pb-2.5 pl-8">
          {t.parts.map((p) => {
            const has = on.includes(p.k);
            const next = has ? on.filter((k) => k !== p.k) : [...on, p.k];
            return (
              <button key={p.k} type="button" data-no-busy aria-pressed={has} onClick={() => tick(i, next.length === t.parts!.length, next)} className={`min-h-10 rounded-xl px-3 text-xs font-semibold ${has ? "bg-success text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                {p.t}
              </button>
            );
          })}
        </div>
      )}
    </li>
  );
}

type Over = Record<string, { done: boolean; on?: string[]; /** Sedang membuka isiannya. */ opening?: boolean }>;
const NONE: Over = {};
const apply = (i: PlanItem, o: Over): PlanItem => {
  const x = o[i.id];
  if (!x) return i;
  return { ...i, done: x.done, tick: i.tick && { ...i.tick, ...(x.on ? { on: x.on } : {}), ...(x.opening ? { hint: "Membuka isiannya..." } : {}) } };
};

/** Isi satu makanan: yang sudah dan yang belum, dengan batang kemajuan. Centangnya milik fitur aslinya, jadi yang selesai di tempat lain otomatis tercentang di sini. */
export function FoodPanel({ id, kind, label, plan, eaten, busy, name, onEat, closed = false }: { /** Hari ini sudah ditutup: minimal separuh sudah cukup. */ closed?: boolean; id: string; kind: FoodKey; label: string; plan: FoodPlan; eaten: boolean; busy: boolean; name: string; onEat: () => void }) {
  const SHOWN = 6;
  const [saving, start] = useTransition();
  // Langsung tercentang di layar; kembali sendiri bila gagal disimpan.
  const [over, mark] = useOptimistic(NONE, (s: Over, x: Over) => ({ ...s, ...x }));
  // Urutan tetap selama daftar terbuka, supaya baris tidak berpindah saat sedang dicentang. Yang baru ditambahkan di atas.
  const [order] = useState(() => new Map(plan.items.map((i, n) => [i.id, n])));
  const items = plan.items.map((i) => apply(i, over)).sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1));
  // Yang terlambat lalu dicentang tetap terlihat selama daftar terbuka, supaya bisa dibatalkan.
  const [kept, setKept] = useState<PlanItem[]>([]);
  const late = [...plan.late, ...kept.filter((k) => ![...plan.late, ...plan.items].some((i) => i.id === k.id)).map((k) => ({ ...k, done: true }))].map((i) => apply(i, over));
  const done = items.filter((i) => i.done).length;
  // Yang dipindah ke besok saat hari ditutup tetap dihitung.
  const total = items.length + (plan.moved ?? 0);
  const left = total - done;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const ready = plan.ready && (closed || !left);

  const tick = (i: PlanItem, on: boolean, slots?: string[]) => {
    const t = i.tick;
    if (!t) return;
    const old = before.get(i.id);
    if (on && !i.done) before.set(i.id, { slots: t.on, value: t.value });
    // Ketuk tulisan: semua waktu sekaligus, atau kembali ke isi sebelumnya.
    const back = old?.slots && old.slots.length < (t.parts?.length ?? 0) ? old.slots : [];
    const next = t.parts ? (slots ?? (on ? t.parts.map((p) => p.k) : back)) : undefined;
    start(async () => {
      if (on && !t.opens && i.geo && !(await passGeo("ws", i.geo))) return;
      mark({ [i.id]: t.opens ? { done: i.done, opening: true } : { done: on, on: next } });
      const r = await tickPlan(t.t, i.id, on, { slots: next, value: on ? undefined : old?.value }).catch((e: unknown) => {
        // Tugas yang butuh isian: aksi aslinya membuka halaman isiannya.
        if (String((e as { digest?: string })?.digest ?? "").startsWith("NEXT_REDIRECT")) throw e;
        return { ok: false, error: "Koneksi terputus. Coba lagi.", review: false };
      });
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      if (r.review) return toast("Terkirim ke atasan. Menunggu ACC.");
      if (on && plan.late.some((l) => l.id === i.id)) setKept((k) => [...k.filter((x) => x.id !== i.id), i]);
      if (on) cheerToast(kind);
    });
  };
  return (
    <div id={id} className="reveal-in mt-2 rounded-2xl bg-white p-3.5 text-ink shadow-soft">
      <p className="flex items-center justify-between text-sm font-bold text-heading">
        <span>{label}</span>
        {total > 0 && <span className="text-xs font-semibold text-muted">{done}/{total} selesai</span>}
      </p>
      {total > 0 && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Kemajuan ${label}`}>
          <div className={`h-full rounded-full transition-all ${left ? "bg-gold" : "bg-success"}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="mt-2 text-xs text-muted">
        {eaten
          ? "Sudah disuapkan hari ini."
          : closed && left
            ? ready
              ? `Hari ini sudah ditutup. ${done} dari ${total} selesai, jadi makanannya tetap siap untuk ${name}.`
              : `Hari ini sudah ditutup dan makanan ini lewat dulu. Besok mulai lagi, ya.${total > 1 ? " Masih mau mencentang? Separuh selesai sudah cukup." : ""}`
            : ready
            ? `Semua selesai. Makanannya siap untuk ${name}.`
            : !items.length
              ? EMPTY[kind]
              : left
                ? `Selesaikan ${left} lagi, baru bisa menyuapi.${items.some((i) => i.tick) ? " Ketuk tulisannya bila sudah dilakukan." : ""}`
                : saving
                  ? "Semua tercentang. Menyiapkan makanannya..."
                  : "Kerjakan satu hal lagi hari ini, baru bisa menyuapi."}
      </p>
      {ready && !eaten && (
        <button type="button" data-no-busy disabled={busy} onClick={onEat} className="btn-primary mt-2 w-full py-3 disabled:opacity-60">
          {busy ? "Nyam..." : `Suapi ${label}`}
        </button>
      )}
      {items.length > 0 && <ul className="mt-1 divide-y divide-line">{items.slice(0, SHOWN).map((i) => <Row key={i.id} i={i} tick={tick} />)}</ul>}
      {items.length > SHOWN && (
        <details className="border-t border-line">
          <summary className="cursor-pointer py-2.5 text-center text-xs font-semibold text-brand">Lihat {items.length - SHOWN} lagi</summary>
          <ul className="divide-y divide-line">{items.slice(SHOWN).map((i) => <Row key={i.id} i={i} tick={tick} />)}</ul>
        </details>
      )}
      {!!plan.moved && <p className="border-t border-line py-2 text-xs text-muted">{plan.moved} tugas dipindah ke besok.</p>}
      {(kind === "rencana" || kind === "kebiasaan") && <QuickForm kind={kind} />}
      {late.length > 0 && (
        <details className="mt-2 rounded-xl bg-paper px-3 py-1" open={!items.length}>
          <summary className="cursor-pointer py-1.5 text-xs font-semibold text-muted">Terlambat dari hari lain. Tidak wajib hari ini.</summary>
          <ul className="divide-y divide-line">{late.map((i) => <Row key={i.id} i={i} tick={tick} />)}</ul>
        </details>
      )}
      {MORE[kind].length > 0 && (
        <p className="mt-2 flex flex-wrap gap-2">
          {MORE[kind].map((m) => (
            <Link key={m.href} href={m.href} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-brand hover:border-gold">
              {m.label}
            </Link>
          ))}
        </p>
      )}
    </div>
  );
}
