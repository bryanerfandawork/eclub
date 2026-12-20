"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, MessageCircleHeart, Sparkles, X } from "lucide-react";
import { saveStory, storyContext, type StoryContext } from "@/app/actions/story";
import { toast } from "@/components/toast";
import { cheer } from "@/lib/praise";
import { suggest } from "@/lib/status-suggest";
import { FEELING_MOOD, HEAVY, feelingOf, matchPlans, storyReply, type Feeling } from "@/lib/story";

type Row = { key: string; kind: "syukur" | "habit" | "plan" | "done" | "uang"; label: string; on: boolean; lock: boolean; id?: string; text?: string; tomorrow?: boolean };
type Ai = { reply: string; feeling: Feeling; syukur: string[]; habits: string[]; done: string[]; plans: { text: string; tomorrow: boolean }[]; uang: string };

const ICON: Record<Row["kind"], string> = { syukur: "🍎", habit: "🥦", plan: "🍞", done: "✅", uang: "🥛" };

/**
 * Cerita ke Tumbu (Ridha, 14 Des 2026): tombol kecil di Taman, kotak cerita baru muncul saat diklik.
 * Avatar membalas dengan bubble chat + ekspresi ikut cerita. Gratis: empati + simpan syukur.
 * Plus: isi laporan otomatis (pratinjau dulu). Pro AI: balasan AI lebih pribadi (1 kredit).
 */
export function StoryChat({ name, first, night }: { name: string; first: string; night: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [ctx, setCtx] = useState<StoryContext | null>(null);
  const [useAi, setUseAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [reply, setReply] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [money, setMoney] = useState("");
  const [saved, setSaved] = useState(false);

  const load = async () => {
    setOpen(true);
    if (!ctx) setCtx(await storyContext().catch(() => ({ habits: [], plans: [], smart: false, ai: false })));
  };

  const react = (f: Feeling) => window.dispatchEvent(new CustomEvent("eclub:avatar-mood", { detail: { mood: FEELING_MOOD[f], ms: 20_000 } }));

  const send = async () => {
    const t = text.trim();
    if (t.length < 3 || busy) return;
    setBusy(true);
    const c = ctx ?? (await storyContext().catch(() => ({ habits: [], plans: [], smart: false, ai: false })));
    setCtx(c);
    const lock = !c.smart;
    let feel: Feeling = feelingOf(t);
    let answer = "";
    let list: Row[] = [];
    let uang = "";
    if (useAi && c.ai) {
      const r = await fetch("/api/ai/cerita", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t, name, first }) })
        .then(async (x) => ({ ok: x.ok, j: (await x.json().catch(() => ({}))) as Ai & { error?: string } }))
        .catch(() => ({ ok: false, j: { error: "Koneksi terputus." } as Ai & { error?: string } }));
      if (r.ok && r.j.reply) {
        feel = r.j.feeling;
        answer = r.j.reply;
        list = [
          ...r.j.syukur.map((s, i) => ({ key: `s${i}`, kind: "syukur" as const, label: s, text: s, on: true, lock: false })),
          ...r.j.habits.map((id) => ({ key: `h${id}`, kind: "habit" as const, id, label: c.habits.find((h) => h.id === id)?.name ?? "Kebiasaan", on: true, lock: false })),
          ...r.j.done.map((id) => ({ key: `d${id}`, kind: "done" as const, id, label: c.plans.find((p) => p.id === id)?.title ?? "Rencana", on: true, lock: false })),
          ...r.j.plans.map((p, i) => ({ key: `p${i}`, kind: "plan" as const, label: p.text, text: p.text, tomorrow: p.tomorrow, on: true, lock: false })),
        ];
        uang = r.j.uang;
      } else toast(r.j.error ?? "Balasan AI belum berhasil, pakai balasan biasa ya.", "error");
    }
    if (!answer) {
      // Tanpa AI: aturan sederhana (lib/status-suggest + lib/story).
      answer = storyReply(feel, first);
      const sug = suggest(t, c.habits);
      const heavy = HEAVY.includes(feel);
      const syukur = sug.filter((s) => s.kind === "syukur").map((s) => s.text);
      if (!syukur.length && !heavy) syukur.push(t.length > 160 ? `${t.slice(0, 157)}…` : t);
      list = [
        ...syukur.slice(0, 3).map((s, i) => ({ key: `s${i}`, kind: "syukur" as const, label: s, text: s, on: true, lock: false })),
        ...sug.flatMap((s, i): Row[] => (s.kind === "habit" ? [{ key: `h${s.id}`, kind: "habit", id: s.id, label: s.label, on: true, lock }] : s.kind === "plan" ? [{ key: `p${i}`, kind: "plan", label: s.text, text: s.text, tomorrow: s.tomorrow, on: true, lock }] : [])),
        ...matchPlans(t, c.plans).map((p) => ({ key: `d${p.id}`, kind: "done" as const, id: p.id, label: p.title, on: true, lock })),
      ];
      uang = sug.find((s) => s.kind === "uang")?.text ?? "";
    }
    react(feel);
    setSaid(t);
    setReply(answer);
    setRows(list);
    setMoney(uang);
    setText("");
    setSaved(false);
    setBusy(false);
  };

  const save = async () => {
    const on = rows.filter((r) => r.on && !r.lock);
    const goMoney = !!money && !!ctx?.smart;
    if (!on.length && !goMoney) return;
    setBusy(true);
    if (on.length) {
      const r = await saveStory({
        syukur: on.filter((x) => x.kind === "syukur").map((x) => x.text ?? x.label),
        habits: on.filter((x) => x.kind === "habit").map((x) => x.id!),
        plans: on.filter((x) => x.kind === "plan").map((x) => ({ text: x.text ?? x.label, tomorrow: x.tomorrow })),
        done: on.filter((x) => x.kind === "done").map((x) => x.id!),
      }).catch(() => ({ ok: false, saved: 0, error: "Koneksi terputus. Coba lagi." }));
      if (!r.ok) {
        setBusy(false);
        return toast(r.error ?? "Gagal menyimpan.", "error");
      }
      toast(`${r.saved} isian laporan tersimpan dari ceritamu 🎉`);
      toast(cheer("laporan", first, name), "cheer");
    }
    setSaved(true);
    setBusy(false);
    if (goMoney) router.push(`/today?isi=uang&catat=${encodeURIComponent(money.slice(0, 300))}`);
    else router.refresh();
  };

  const pill = night ? "bg-white/15 text-white hover:bg-white/25" : "bg-white/80 text-heading hover:bg-white";
  if (!open)
    return (
      <button type="button" onClick={load} className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow-soft transition active:scale-95 ${pill}`} data-tour="cerita">
        <MessageCircleHeart className="h-4 w-4 text-brand" /> Cerita ke {name}
      </button>
    );

  const free = rows.filter((r) => !r.lock);
  const locked = rows.filter((r) => r.lock);
  return (
    <div className="mt-2 w-full max-w-sm rounded-2xl bg-white p-3 text-left text-ink shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-heading">💬 Cerita ke {name}</p>
        <button type="button" onClick={() => setOpen(false)} aria-label="Tutup kotak cerita" className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-paper">
          <X className="h-4 w-4" />
        </button>
      </div>

      {said && (
        <div className="mt-2 space-y-2">
          <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3 py-2 text-sm text-white">{said}</p>
          <p className="reveal-in max-w-[90%] rounded-2xl rounded-bl-md bg-[#FFF4DD] px-3 py-2 text-sm">
            <span className="block text-[11px] font-bold text-brand">{name}</span>
            {reply}
          </p>
        </div>
      )}

      {said && !saved && (free.length > 0 || locked.length > 0 || money) && (
        <div className="mt-3 rounded-xl bg-paper p-2.5">
          <p className="text-xs font-bold text-heading">Masukkan ke laporan hari ini?</p>
          <ul className="mt-1.5 space-y-1">
            {free.map((r) => (
              <li key={r.key}>
                <label className="flex items-start gap-2 text-xs">
                  <input type="checkbox" className="mt-0.5" checked={r.on} onChange={(e) => setRows((s) => s.map((x) => (x.key === r.key ? { ...x, on: e.target.checked } : x)))} />
                  <span>
                    {ICON[r.kind]} {r.kind === "syukur" ? "Syukur" : r.kind === "habit" ? "Centang kebiasaan" : r.kind === "done" ? "Tandai selesai" : r.tomorrow ? "Rencana besok" : "Rencana baru"}: <b>{r.label}</b>
                  </span>
                </label>
              </li>
            ))}
            {ctx?.smart && money && (
              <li className="text-xs">
                {ICON.uang} Uang: <b>{money}</b> <span className="text-muted">(dibuka di lembar Catat untuk dicek)</span>
              </li>
            )}
          </ul>
          {(locked.length > 0 || (!ctx?.smart && money)) && (
            <div className="mt-2 rounded-lg border border-dashed border-gold/60 bg-white p-2 text-xs">
              <p className="flex items-center gap-1 font-bold text-brand">
                <Lock className="h-3.5 w-3.5" /> Plus: {name} bisa mengisi ini otomatis
              </p>
              <ul className="mt-1 space-y-0.5 text-muted">
                {locked.slice(0, 4).map((r) => (
                  <li key={r.key}>
                    {ICON[r.kind]} {r.label}
                  </li>
                ))}
                {!ctx?.smart && money && <li>{ICON.uang} {money}</li>}
              </ul>
              <Link href="/fitur-plus" className="mt-1 inline-block font-bold text-brand underline">
                Lihat fitur Plus
              </Link>
            </div>
          )}
          {(free.some((r) => r.on) || (ctx?.smart && money)) && (
            <button type="button" onClick={save} disabled={busy} className="btn-primary mt-2 w-full py-2 text-sm">
              {busy ? "Menyimpan…" : "Simpan ke laporan"}
            </button>
          )}
        </div>
      )}
      {saved && <p className="mt-2 text-center text-xs font-semibold text-success">Tersimpan ✓ {name} kenyang dengar ceritamu.</p>}
      {said && (
        <p className="mt-2 text-center text-xs text-muted">
          Mau bercerita lebih panjang dan rahasia?{" "}
          <Link href="/diary" className="font-semibold text-brand underline">
            Tulis di Diary
          </Link>
        </p>
      )}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={1200}
        placeholder={said ? "Ada lagi yang mau diceritakan?" : `Ceritakan harimu ke ${name}… misal: Alhamdulillah tadi closing 2 pesanan, sudah olahraga, bensin 30rb. Capek tapi senang.`}
        className="input mt-3 w-full text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        {ctx?.ai ? (
          <label className="flex items-center gap-1.5 text-xs font-semibold text-heading">
            <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
            <Sparkles className="h-3.5 w-3.5 text-gold" /> Balas pakai AI (1 kredit)
          </label>
        ) : (
          <Link href="/paket" className="text-[11px] font-semibold text-muted underline">
            ✨ Balasan AI: Pro AI
          </Link>
        )}
        <button type="button" onClick={send} disabled={busy || text.trim().length < 3} className="btn-primary px-4 py-2 text-sm">
          {busy ? "…" : "Kirim"}
        </button>
      </div>
    </div>
  );
}
