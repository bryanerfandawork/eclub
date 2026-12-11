"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, SendHorizontal, Sparkles } from "lucide-react";
import { guessCategory, type Draft } from "@/lib/fin-parse";
import { setLastReceipt } from "@/lib/drive";

type Status = { ai: boolean; plus?: boolean; used: number; limit: number | null };

/** Perkecil foto di HP sebelum dikirim (lebih cepat & hemat kuota internet). */
export async function shrink(file: File): Promise<{ data: string; media: string }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) {
    const buf = await file.arrayBuffer();
    let bin = "";
    new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
    return { data: btoa(bin), media: file.type || "image/jpeg" };
  }
  const max = 1600;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return { data: c.toDataURL("image/jpeg", 0.82).split(",")[1], media: "image/jpeg" };
}

const EXAMPLES = ["beli bawang 5rb, cabe 10rb, bensin 50rb", "gaji masuk 5jt ke BCA", "jual 10 kue 150rb usaha"];

/** Gelembung chat dari asisten. */
export function AssistantBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-gold">
        <Sparkles className="h-3.5 w-3.5" />
      </span>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-sm leading-relaxed text-heading shadow-soft">{children}</div>
    </div>
  );
}

export function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-sm leading-relaxed text-white">{children}</div>
    </div>
  );
}

/**
 * Asisten Catat: cerita transaksi seperti chat, formulir terisi otomatis. Bisa beberapa transaksi sekaligus.
 * Ketik biasa gratis untuk semua (pembaca sederhana tanpa AI). Foto nota & pembacaan AI khusus Pro AI (tombol kamera tetap tampil untuk member lain sebagai ajakan).
 */
export function SmartBar({ onDrafts, plus, onLocked }: { onDrafts: (d: Draft[], src: "scan" | "chat", said?: string) => void; plus: boolean; onLocked: () => void }) {
  const [text, setText] = useState("");
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState<"" | "scan" | "chat">("");
  const [err, setErr] = useState("");
  const [st, setSt] = useState<Status | null>(null);
  // Belum jelas masuk atau keluar: tanya dulu sebelum mengisi formulir.
  const [ask, setAsk] = useState<{ drafts: Draft[]; src: "scan" | "chat"; said?: string } | null>(null);
  const pending = ask?.drafts.find((d) => d.kind_sure === false || d.book_choices?.length);
  const next = (drafts: Draft[]) => {
    if (!ask) return;
    if (drafts.some((d) => d.kind_sure === false || d.book_choices?.length)) return setAsk({ ...ask, drafts });
    setAsk(null);
    onDrafts(drafts, ask.src, ask.said);
  };
  const answer = (k: "in" | "out") => {
    if (!ask) return;
    const many = ask.drafts.length > 1;
    next(ask.drafts.map((d) => (d.kind_sure === false && d.kind !== k ? { ...d, kind: k, category: guessCategory(` ${(many ? d.note : (ask.said ?? d.note)).toLowerCase()} `, d.wallet, k), pay_personal: k === "in" ? null : d.pay_personal, kind_sure: true } : { ...d, kind_sure: true })));
  };
  const pickBook = (id: string) => {
    if (!ask) return;
    next(ask.drafts.map((d) => (d.book_choices?.length ? { ...d, book_id: id, pocket_id: d.book_id === id ? d.pocket_id : null, book_choices: undefined } : d)));
  };
  const file = useRef<HTMLInputElement>(null);
  // Ketik terbuka untuk semua. Foto nota hanya Pro AI (server yang menentukan, dan saat AI aktif).
  const smart = st?.plus === true;

  useEffect(() => {
    fetch("/api/keuangan/pintar")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setSt(j))
      .catch(() => {});
  }, [plus]);

  const send = async (body: Record<string, string>, src: "scan" | "chat") => {
    setBusy(src);
    setErr("");
    if (body.text) setSaid(body.text);
    try {
      const r = await fetch("/api/keuangan/pintar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { drafts?: Draft[]; error?: string; used?: number; limit?: number | null; plus?: boolean };
      if (j.plus === false && body.image) return onLocked();
      if (!r.ok || !j.drafts?.length) return setErr(j.error ?? "Belum berhasil. Coba lagi.");
      if (j.used != null && st) setSt({ ...st, used: j.used });
      setText("");
      if (j.drafts.some((d) => d.kind_sure === false || d.book_choices?.length)) return setAsk({ drafts: j.drafts, src, said: body.text });
      onDrafts(j.drafts, src, body.text);
    } catch {
      setErr("Koneksi terputus. Coba lagi.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mb-4 rounded-3xl bg-gold-soft/40 p-3 ring-1 ring-gold/40">
      <p className="mb-2.5 flex items-center gap-1.5 px-1 text-xs font-bold text-heading">
        <span className="h-2 w-2 rounded-full bg-success" /> Asisten Catat
      </p>
      <div className="space-y-2">
        <AssistantBubble>
          Halo! 👋 Cerita aja transaksimu, <b>aku yang catat dan rapikan laporan keuanganmu.</b> Bisa beberapa sekaligus, misal <i>&quot;beli bawang 5rb, cabe 10rb, bensin 50rb&quot;</i>.
        </AssistantBubble>
        {said && <UserBubble>{said}</UserBubble>}
        {busy === "chat" && (
          <AssistantBubble>
            <span className="inline-flex items-center gap-1.5 text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Sebentar, aku catat…</span>
          </AssistantBubble>
        )}
        {err && <AssistantBubble>{err}</AssistantBubble>}
        {pending?.book_choices?.length ? (
          <AssistantBubble>
            Untuk usaha yang mana?
            <span className="mt-2 flex flex-wrap gap-2">
              {pending.book_choices.map((b) => (
                <button key={b.id} type="button" onClick={() => pickBook(b.id)} className="rounded-full bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand ring-1 ring-brand/30">
                  🏪 {b.name}
                </button>
              ))}
            </span>
          </AssistantBubble>
        ) : pending && (
          <AssistantBubble>
            Ini uang <b>masuk</b> atau uang <b>keluar</b>?
            <span className="mt-2 flex gap-2">
              <button type="button" onClick={() => answer("in")} className="rounded-full bg-success/10 px-3 py-1.5 text-xs font-bold text-success ring-1 ring-success/30">
                💰 Uang masuk
              </button>
              <button type="button" onClick={() => answer("out")} className="rounded-full bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand ring-1 ring-brand/30">
                💸 Uang keluar
              </button>
            </span>
          </AssistantBubble>
        )}
      </div>
      {!said && (
        <div className="mt-2.5 -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {EXAMPLES.map((x) => (
            <button key={x} type="button" onClick={() => setText(x)} className="shrink-0 rounded-full border border-gold/60 bg-white px-3 py-1 text-xs font-medium text-ink hover:bg-paper">
              {x}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2.5 flex items-end gap-2">
        {st?.ai && (
          <button type="button" disabled={!!busy} onClick={() => (smart ? file.current?.click() : onLocked())} aria-label="Foto nota" title={smart ? "Foto nota" : "Foto nota (Pro AI)"} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-brand shadow-soft disabled:opacity-60">
            {!smart && <span className="absolute -top-1 -right-1 rounded-full bg-gold px-1 text-[8px] leading-3 font-bold text-heading">AI</span>}
            {busy === "scan" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          </button>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={1}
          maxLength={1000}
          placeholder="Ketik transaksimu di sini…"
          className="input min-h-[44px] flex-1 resize-none rounded-3xl bg-white py-2.5 text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && text.trim()) {
              e.preventDefault();
              send({ text: text.trim() }, "chat");
            }
          }}
        />
        <button
          type="button"
          aria-label="Kirim"
          disabled={!text.trim() || !!busy}
          onClick={() => send({ text: text.trim() }, "chat")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white shadow-soft transition hover:bg-brand-soft disabled:opacity-50"
        >
          <SendHorizontal className="h-4 w-4" />
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setLastReceipt(f);
          setBusy("scan");
          const img = await shrink(f).catch(() => null);
          if (!img) {
            setBusy("");
            return setErr("Foto tidak bisa dibuka. Coba foto ulang.");
          }
          send({ image: img.data, media: img.media }, "scan");
        }}
      />
    </div>
  );
}
