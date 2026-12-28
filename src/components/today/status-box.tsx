"use client";

import { Suspense, use, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Send, Sparkles } from "lucide-react";
import { Info } from "@/components/info";
import { saveStatus } from "@/app/actions/status";
import { openQuickAdd, openQuickAddDrafts } from "@/components/finance/quick-add";
import { cheerToast, toast } from "@/components/toast";
import { parseMany } from "@/lib/fin-parse";
import { suggest, type HabitLite, type Suggestion } from "@/lib/status-suggest";
import type { Book } from "@/lib/finance";
import type { Pocket } from "@/lib/pockets";

const ICON: Record<Suggestion["kind"], string> = { syukur: "🙏", habit: "🔁", plan: "✅", uang: "💸" };
const TITLE: Record<Suggestion["kind"], string> = { syukur: "Simpan sebagai syukur", habit: "Centang kebiasaan", plan: "Tambah rencana", uang: "Catat keuangan" };

const TILE = "flex flex-col items-center gap-1.5 rounded-xl py-1 text-center transition active:scale-95";

/**
 * "Ada kabar apa hari ini?" (Hari ini, 13 Des 2026, Ridha). Seperti menulis status: cukup cerita,
 * EClub menyarankan isian syukur, kebiasaan, rencana, dan keuangan. Member memilih, lalu Simpan.
 * Di bawahnya 4 tombol yang dipakai setiap hari: Uang · Tugas · Kebiasaan · Syukur, sekaligus tanda sudah diisi atau belum
 * (27 Des 2026, menggantikan kartu Syukur yang terpisah).
 */
export type DayState = Record<"uang" | "tugas" | "kebiasaan" | "syukur", { done: boolean; note?: string }>;

function Tile({ emoji, label, s }: { emoji: string; label: string; s: { done: boolean; note?: string } }) {
  return (
    <>
      <span className={`relative grid h-12 w-12 place-items-center rounded-2xl text-2xl ${s.done ? "bg-success/10" : "bg-paper"}`}>
        {emoji}
        {!s.done && s.note && <span className="absolute -top-1.5 -right-2 rounded-full bg-brand px-1.5 py-0.5 text-[10px] leading-none font-bold text-white ring-2 ring-card">{s.note}</span>}
        {s.done && (
          <span className="absolute -top-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-success text-white ring-2 ring-card">
            <Check className="h-3 w-3" strokeWidth={3.5} />
          </span>
        )}
      </span>
      <span className="text-xs font-semibold text-heading">
        {label}
        {s.done && <span className="sr-only"> (sudah)</span>}
      </span>
    </>
  );
}

const EMPTY = { done: false };

/** 4 tombol harian. Selama angkanya dimuat, tombolnya sudah tampil dan bisa ditekan. */
function Tiles({ day }: { day: (DayState & { hasHabits: boolean }) | null }) {
  return (
    <div className="mt-4 grid grid-cols-4 gap-1">
      <button type="button" onClick={() => openQuickAdd()} data-no-busy className={TILE}>
        <Tile emoji="💸" label="Uang" s={day?.uang ?? EMPTY} />
      </button>
      <a href="#rencana" className={TILE}>
        <Tile emoji="✅" label="Tugas" s={day?.tugas ?? EMPTY} />
      </a>
      <a href={!day || day.hasHabits ? "#kebiasaan" : "/tantangan#kebiasaan"} className={TILE}>
        <Tile emoji="🔁" label="Kebiasaan" s={day?.kebiasaan ?? EMPTY} />
      </a>
      <Link href="/kebiasaan" className={TILE}>
        <Tile emoji="🙏" label="Syukur" s={day?.syukur ?? EMPTY} />
      </Link>
    </div>
  );
}
const LiveTiles = ({ day }: { day: Promise<(DayState & { hasHabits: boolean }) | null> }) => <Tiles day={use(day)} />;

/** habits, money, dan day dikirim sebagai janji (promise): kartu ini langsung bisa ditulisi, isinya menyusul. */
export function StatusBox({ first, habits, money, day }: { first: string; habits: Promise<HabitLite[]>; money: Promise<{ pockets: Pocket[]; books: Book[] }>; day: Promise<(DayState & { hasHabits: boolean }) | null> }) {
  const [text, setText] = useState("");
  const [list, setList] = useState<Suggestion[] | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const placeholder = useMemo(() => (first ? `Ada kabar apa, ${first}?` : "Ada kabar apa hari ini?"), [first]);

  const look = () => start(async () => {
    const s = suggest(text, await habits);
    setList(s);
    setPicked(new Set(s.map((_, i) => i)));
    if (!s.length) toast("Belum ada yang bisa disarankan. Coba ceritakan perasaan, kebiasaan, rencana, atau uang hari ini.", "error");
  });

  const save = () => {
    if (!list) return;
    const chosen = list.filter((_, i) => picked.has(i));
    const cash = chosen.find((s) => s.kind === "uang");
    start(async () => {
      const rest = chosen.filter((s) => s.kind !== "uang");
      if (rest.length) {
        const r = await saveStatus({
          syukur: rest.filter((s) => s.kind === "syukur").map((s) => s.text),
          habits: rest.filter((s): s is Extract<Suggestion, { kind: "habit" }> => s.kind === "habit").map((s) => s.id),
          plans: rest.filter((s): s is Extract<Suggestion, { kind: "plan" }> => s.kind === "plan").map((s) => ({ text: s.text, tomorrow: s.tomorrow })),
        }).catch(() => ({ ok: false, saved: 0, error: "Koneksi terputus. Coba lagi." }));
        if (!r.ok) return toast(r.error ?? "Gagal menyimpan.", "error");
        toast(`${r.saved} isian tersimpan${r.error ? ` (${r.error})` : ""} 🎉`);
        cheerToast("laporan");
      }
      if (cash) {
        const { pockets, books } = await money;
        const drafts = parseMany(cash.text, pockets, books);
        if (drafts.length) openQuickAddDrafts(drafts, cash.text);
        else openQuickAdd({ note: cash.text });
      }
      setText("");
      setList(null);
    });
  };

  return (
    <section className="card p-4" aria-label="Ada kabar apa hari ini">
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setList(null);
          }}
          rows={Math.min(5, Math.max(1, Math.ceil(text.length / 34)))}
          maxLength={600}
          placeholder={placeholder}
          className="input min-h-[44px] flex-1 resize-none py-2.5 text-sm"
          aria-label={placeholder}
        />
        <button type="button" onClick={look} disabled={text.trim().length < 3 || pending} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-white disabled:opacity-40" aria-label="Lihat saran" data-no-busy>
          <Send className="h-4 w-4" />
        </button>
        {!text && (
          <Info title="Cukup cerita" className="mb-3 !ml-0">
            Tulis apa saja soal harimu, misalnya: <b>&quot;Syukur jualan laris, sudah olahraga pagi, bensin 30rb, besok mau ke supplier&quot;</b>. EClub menyarankan mana yang jadi syukur, kebiasaan, rencana, dan catatan uang. Kamu tinggal pilih lalu simpan.
          </Info>
        )}
      </div>

      {list && list.length > 0 && (
        <div className="mt-3 rounded-xl bg-paper p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-heading">
            <Sparkles className="h-3.5 w-3.5 text-gold" /> Saran isian. Pilih yang mau disimpan:
          </p>
          <ul className="mt-2 space-y-1.5">
            {list.map((s, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-card px-2.5 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.has(i)}
                    onChange={() =>
                      setPicked((p) => {
                        const n = new Set(p);
                        if (n.has(i)) n.delete(i);
                        else n.add(i);
                        return n;
                      })
                    }
                    className="mt-0.5 h-4 w-4 accent-brand"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-semibold text-muted">
                      {s.kind === "habit" ? s.emoji : ICON[s.kind]} {TITLE[s.kind]}{s.kind === "plan" ? (s.tomorrow ? " besok" : " hari ini") : ""}
                    </span>
                    <span className="block text-heading">{s.kind === "habit" ? s.label : s.text}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" onClick={save} disabled={!picked.size || pending} className="btn-primary mt-3 w-full py-2.5" data-no-busy>
            {pending ? "Menyimpan..." : `Simpan ${picked.size} isian`}
          </button>
        </div>
      )}

      <Suspense fallback={<Tiles day={null} />}>
        <LiveTiles day={day} />
      </Suspense>
    </section>
  );
}
