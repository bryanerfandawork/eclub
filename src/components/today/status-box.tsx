"use client";

import { useMemo, useState, useTransition } from "react";
import { Send, Sparkles } from "lucide-react";
import { saveStatus } from "@/app/actions/status";
import { openQuickAdd, openQuickAddDrafts } from "@/components/finance/quick-add";
import { cheerToast, toast } from "@/components/toast";
import { parseMany } from "@/lib/fin-parse";
import { suggest, type HabitLite, type Suggestion } from "@/lib/status-suggest";
import type { Book } from "@/lib/finance";
import type { Pocket } from "@/lib/pockets";

const ICON: Record<Suggestion["kind"], string> = { syukur: "🙏", habit: "🔁", plan: "✅", uang: "💸" };
const TITLE: Record<Suggestion["kind"], string> = { syukur: "Simpan sebagai syukur", habit: "Centang kebiasaan", plan: "Tambah rencana", uang: "Catat keuangan" };

/**
 * "Ada kabar apa hari ini?" (Hari ini, 13 Des 2026, Ridha). Seperti menulis status: cukup cerita,
 * EClub menyarankan isian syukur, kebiasaan, rencana, dan keuangan. Member memilih, lalu Simpan.
 * Di bawahnya pintasan kecil: Catat uang · Tugas · Kebiasaan · Syukur.
 */
export function StatusBox({ first, habits, pockets, books }: { first: string; habits: HabitLite[]; pockets: Pocket[]; books: Book[] }) {
  const [text, setText] = useState("");
  const [list, setList] = useState<Suggestion[] | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const placeholder = useMemo(() => `Ada kabar apa hari ini, ${first}?`, [first]);

  const look = () => {
    const s = suggest(text, habits);
    setList(s);
    setPicked(new Set(s.map((_, i) => i)));
    if (!s.length) toast("Belum ada yang bisa disarankan. Coba ceritakan perasaan, kebiasaan, rencana, atau uang hari ini.", "error");
  };

  const save = () => {
    if (!list) return;
    const chosen = list.filter((_, i) => picked.has(i));
    const money = chosen.find((s) => s.kind === "uang");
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
      if (money) {
        const drafts = parseMany(money.text, pockets, books);
        if (drafts.length) openQuickAddDrafts(drafts, money.text);
        else openQuickAdd({ note: money.text });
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
      </div>
      {!list && !text && <p className="mt-1.5 text-[11px] text-muted">Contoh: &quot;Alhamdulillah jualan laris, sholat subuh di masjid, bensin 30rb, besok mau ke supplier&quot;</p>}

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
                    className="mt-0.5 h-4 w-4 accent-[#8B2220]"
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

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-brand">
        <button type="button" onClick={() => openQuickAdd()} data-no-busy>
          💸 Catat uang
        </button>
        <a href="#rencana">✅ Tugas</a>
        <a href="#kebiasaan">🔁 Kebiasaan</a>
        <a href="#syukur">🙏 Syukur</a>
      </div>
    </section>
  );
}
