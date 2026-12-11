"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Copy, Loader2, Mic, MicOff, RotateCcw, SendHorizontal, Sparkles } from "lucide-react";
import { DATA_SEP, MODES, cleanActions, type AiAction, type ChatMode } from "@/lib/ai-actions";
import type { Draft } from "@/lib/fin-parse";
import { shrink } from "@/components/finance/smart-bar";
import { setLastReceipt } from "@/lib/drive";
import { openQuickAddDrafts } from "@/components/finance/quick-add";
import { ActionCards } from "./action-cards";
import { Rich } from "./rich";

type Msg = { role: "user" | "assistant"; content: string; mode?: string | null; actions?: AiAction[] | null };
type Quota = { used: number; limit: number | null; left: number | null; cost?: number; pool?: number | null; poolLeft?: number | null; balance?: number; ok?: boolean };

const SUGGEST: Record<ChatMode, string[]> = {
  cerita: ["Hari ini aku capek banget, boleh cerita?", "Bulan ini aku boros di mana?", "Kalau aku nabung 500rb per bulan, kapan mimpiku tercapai?", "Apa yang paling perlu aku kerjakan hari ini?"],
  jurnal: ["Tadi ketemu klien, besok kirim proposal. Habis 30rb buat makan siang pakai OVO. Bersyukur dapat order baru.", "Pagi olahraga, siang jualan laku 450rb, sore bayar listrik 200rb. Besok mau mulai bikin konten tiap hari."],
  coach: ["Buatkan analisis SWOT usaha saya", "Bantu tentukan harga jual yang sehat dari biaya usaha saya", "Susun rencana 90 hari dari posisi SEF saya", "Buatkan rencana pelunasan tagihan saya", "Analisis keuangan saya bulan ini secara mendalam"],
  tulis: ["Buatkan caption jualan untuk produk saya", "Tulis pesan tagihan yang sopan untuk klien yang telat bayar", "Buatkan bio singkat usaha saya untuk Instagram", "Tulis pesan penawaran kerja sama ke calon mitra"],
};

type SpeechRec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

/**
 * Asisten Pro AI: satu layar chat untuk curhat, jurnal, coach, dan bantu tulis.
 * Usulan AI muncul sebagai kartu (rencana, kebiasaan, catat uang, syukur) yang tinggal disetujui.
 * Bisa bicara (pesan suara, gratis lewat pengenal suara HP) dan foto nota.
 */
export function AsistenChat({ firstName, dreams, initialQ, initialMode }: { firstName: string; dreams: { id: string; title: string }[]; initialQ?: string; initialMode?: ChatMode }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [mode, setMode] = useState<ChatMode>(initialMode ?? "cerita");
  const [input, setInput] = useState(initialQ ?? "");
  const [busy, setBusy] = useState<"" | "chat" | "scan">("");
  const [quotas, setQuotas] = useState<Record<string, Quota>>({});
  const [error, setError] = useState("");
  const [topup, setTopup] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const autoSent = useRef(false);

  useEffect(() => {
    fetch("/api/ai/chat")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        setMsgs((j.history ?? []).map((m: Msg) => ({ ...m, actions: cleanActions(m.actions) })));
        setQuotas(j.quotas ?? {});
      })
      .finally(() => setLoaded(true));
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    setVoiceOk(!!(W.SpeechRecognition || W.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  // Dibuka dari tombol "Tanya AI" di fitur lain: langsung kirim pertanyaannya.
  useEffect(() => {
    if (loaded && initialQ && !autoSent.current) {
      autoSent.current = true;
      send(initialQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const feature = MODES.find((m) => m.key === mode)!.feature;
  const q = quotas[feature];

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setError("");
    setTopup(false);
    setInput("");
    setMsgs((m) => [...m, { role: "user", content: message, mode }, { role: "assistant", content: "", mode }]);
    setBusy("chat");
    try {
      const r = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, mode }) });
      if (!r.ok || !r.body) {
        const j = (await r.json().catch(() => ({}))) as { error?: string; topup?: boolean };
        setMsgs((m) => m.slice(0, -2));
        setInput(message);
        setError(j.error ?? "Gagal mengirim. Coba lagi.");
        setTopup(!!j.topup);
        return;
      }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let all = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        all += dec.decode(value, { stream: true });
        const shown = all.split(DATA_SEP)[0];
        setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: shown, mode }]);
      }
      const [shown, data] = all.split(DATA_SEP);
      let actions: AiAction[] = [];
      if (data) {
        try {
          const j = JSON.parse(data) as { actions?: unknown; feature?: string; quota?: Quota | null };
          actions = cleanActions(j.actions);
          if (j.feature && j.quota) {
            const nq = j.quota;
            // Kredit bulanan & saldo berlaku untuk semua mode: perbarui juga mode lain.
            setQuotas((qs) => Object.fromEntries([...Object.entries(qs).map(([k, v]) => [k, { ...v, poolLeft: nq.poolLeft, balance: nq.balance }]), [j.feature!, nq]]));
          }
        } catch {}
      }
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: shown, mode, actions }]);
    } catch {
      setError("Koneksi terputus. Coba lagi.");
    } finally {
      setBusy("");
    }
  }

  function toggleMic() {
    if (listening) return recRef.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Rec = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = "id-ID";
    rec.interimResults = true;
    rec.continuous = true;
    const base = input ? input.trimEnd() + " " : "";
    rec.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setInput(base + t);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function scan(f: File) {
    setBusy("scan");
    setError("");
    setLastReceipt(f);
    try {
      const img = await shrink(f);
      const r = await fetch("/api/keuangan/pintar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: img.data, media: img.media }) });
      const j = (await r.json().catch(() => ({}))) as { drafts?: Draft[]; error?: string };
      if (!r.ok || !j.drafts?.length) return setError(j.error ?? "Nota belum terbaca.");
      openQuickAddDrafts(j.drafts, undefined, "scan");
    } catch {
      setError("Foto tidak bisa dibuka. Coba foto ulang.");
    } finally {
      setBusy("");
    }
  }

  async function reset() {
    if (!msgs.length) return;
    setMsgs([]);
    await fetch("/api/ai/chat", { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col lg:min-h-[calc(100dvh-10rem)]">
      {/* Pilihan mode */}
      <div className="sticky top-[57px] z-10 -mx-5 flex items-center gap-2 overflow-x-auto bg-paper/90 px-5 py-2 backdrop-blur lg:top-0 lg:mx-0 lg:px-0">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMode(m.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${mode === m.key ? "bg-brand text-white shadow-soft" : "border border-line bg-white text-heading"}`}
          >
            <span>{m.emoji}</span> {m.label}
          </button>
        ))}
        {msgs.length > 0 && (
          <button type="button" onClick={reset} className="ml-auto flex shrink-0 items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-muted hover:bg-white" title="Mulai percakapan baru">
            <RotateCcw className="h-3.5 w-3.5" /> Baru
          </button>
        )}
      </div>

      <div className="flex-1 space-y-4 py-4">
        {loaded && msgs.length === 0 && (
          <div className="animate-rise">
            <div className="rounded-3xl bg-brand p-5 text-white shadow-lift">
              <p className="flex items-center gap-2 text-sm font-semibold text-gold">
                <Sparkles className="h-4 w-4" /> Asisten Pro AI
              </p>
              <p className="mt-2 text-xl font-bold">Halo {firstName}, mau cerita apa hari ini?</p>
              <p className="mt-1 text-sm text-white/75">Saya sudah kenal mimpi, rencana, dan keuangan Anda. Cerita saja seperti ke teman. Yang bisa dicatat akan saya siapkan, Anda tinggal setuju.</p>
            </div>
            <p className="mt-5 mb-2 text-xs font-bold tracking-wide text-muted uppercase">{MODES.find((m) => m.key === mode)!.hint}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {SUGGEST[mode].map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-2xl border border-line bg-white p-3.5 text-left text-sm text-heading transition hover:border-brand/40 hover:shadow-soft">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-white">{m.content}</div>
            </div>
          ) : (
            <div key={i}>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-gold">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div className="group relative max-w-[88%] rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[15px] leading-relaxed text-ink shadow-soft">
                  {m.content ? <Rich text={m.content} /> : <span className="inline-flex items-center gap-1.5 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Sedang berpikir…</span>}
                  {m.content && !busy && m.mode === "tulis" && (
                    <button type="button" onClick={() => navigator.clipboard?.writeText(m.content)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-brand">
                      <Copy className="h-3.5 w-3.5" /> Salin
                    </button>
                  )}
                </div>
              </div>
              {!!m.actions?.length && <ActionCards actions={m.actions} dreams={dreams} />}
            </div>
          ),
        )}
        {busy === "scan" && (
          <p className="flex items-center gap-2 pl-9 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Membaca nota…
          </p>
        )}
        {error && (
          <div className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
            <p>{error}</p>
            {topup && (
              <Link href="/beli/kredit" className="btn-gold mt-3 w-full py-2.5 text-sm">
                <Sparkles className="h-4 w-4" /> Tambah Kredit AI
              </Link>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Kotak tulis */}
      <div className="sticky bottom-[96px] z-10 -mx-5 bg-gradient-to-t from-paper via-paper to-transparent px-5 pt-3 pb-2 lg:bottom-0 lg:mx-0 lg:px-0 lg:pb-4">
        <div className="flex items-end gap-2 rounded-[28px] border border-line bg-white p-2 shadow-lift">
          <button type="button" onClick={() => file.current?.click()} disabled={!!busy} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-brand hover:bg-paper disabled:opacity-50" aria-label="Foto nota" title="Foto nota">
            <Camera className="h-5 w-5" />
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={listening ? "Silakan bicara…" : mode === "jurnal" ? "Ceritakan hari Anda…" : "Tulis atau tekan mic untuk bicara…"}
            className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-[15px] outline-none"
          />
          {voiceOk && (
            <button type="button" onClick={toggleMic} className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${listening ? "animate-pulse bg-danger text-white" : "text-brand hover:bg-paper"}`} aria-label={listening ? "Berhenti merekam" : "Bicara"}>
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <button type="button" onClick={() => send(input)} disabled={!input.trim() || !!busy} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40" aria-label="Kirim">
            {busy === "chat" ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted">
          {q?.poolLeft != null && (
            <>
              Kredit bulan ini {q.poolLeft}
              {q.balance ? ` + ${q.balance} tambahan` : ""}
              {q.cost && q.cost > 1 ? ` (1 sesi = ${q.cost} kredit)` : ""} ·{" "}
              <Link href="/beli/kredit" className="font-semibold text-brand underline-offset-2 hover:underline">
                Tambah
              </Link>{" "}
              ·{" "}
            </>
          )}
          AI bisa keliru, cek lagi sebelum menyimpan.
        </p>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) scan(f);
        }}
      />
    </div>
  );
}
