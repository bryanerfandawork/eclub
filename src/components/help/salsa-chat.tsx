"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, MessageCircle, Send } from "lucide-react";
import { PLAN_LABEL, confidentHit, normalize, type GuideArticle } from "@/lib/guide";
import { SalsaAvatar } from "./salsa-avatar";

/**
 * Salsa, asisten bantuan EClub (Ridha, 11 Des 2026): TANPA AI.
 * Membaca kata kunci pertanyaan, mencocokkan dengan artikel Pusat Informasi (src/lib/guide.ts),
 * lalu mengarahkan ke artikelnya. Tidak ketemu → tombol chat admin lewat WhatsApp.
 * Beda dengan Asisten Pro AI (/asisten) yang membantu hidup & usaha secara pribadi.
 */

type Msg =
  | { from: "user"; text: string }
  | { from: "salsa"; text: string; article?: GuideArticle; more?: GuideArticle[]; wa?: string; ask?: boolean };

const CHIPS = ["Catat keuangan", "Tambah rencana", "Nyalakan notifikasi", "Tulis mimpi", "Upgrade ke Plus", "Undang tim", "Lupa kata sandi"];

const has = (q: string, words: string[]) => words.some((w) => ` ${q} `.includes(` ${w} `));

function reply(raw: string, free: boolean, hide: string[]): Msg {
  const q = normalize(raw);
  if (has(q, ["admin", "cs", "manusia", "orang", "customer service", "komplain"]) && q.split(" ").length <= 5)
    return { from: "salsa", text: "Boleh, langsung chat admin EClub lewat WhatsApp ya. Biasanya dibalas di jam kerja.", wa: raw };
  if (/^(halo|hai|hi|hello|hallo|pagi|siang|sore|malam|assalamualaikum|salam)\b/.test(q) && q.split(" ").length <= 3)
    return { from: "salsa", text: "Halo juga! 👋 Aku Salsa. Lagi cari apa? Ketik saja, misalnya \"cara catat pengeluaran\" atau \"undang anggota tim\"." };
  if (/^(makasih|terima kasih|thanks|thank you|tq|ok|oke|sip|siap|mantap)\b/.test(q) && q.split(" ").length <= 4)
    return { from: "salsa", text: "Sama-sama! 😊 Kalau ada yang bingung lagi, tanya aku kapan saja ya." };
  const { top, hits, sure } = confidentHit(raw, hide);
  if (top && sure) {
    const lock = free && (top.plan === "plus" || top.plan === "pro") ? ` Fitur ini untuk akun ${PLAN_LABEL[top.plan]}.` : "";
    return { from: "salsa", text: `Ini yang aku temukan.${lock}`, article: top, more: hits.slice(1).map((h) => h.article), ask: true };
  }
  if (hits.length)
    return { from: "salsa", text: "Aku belum yakin, mungkin maksudnya salah satu ini? Kalau bukan, coba pakai kata lain atau chat admin.", more: hits.map((h) => h.article), wa: raw };
  return { from: "salsa", text: "Maaf, aku belum menemukan jawabannya di Pusat Informasi. 🙏 Coba pakai kata lain, atau tanyakan langsung ke admin lewat WhatsApp.", wa: raw };
}

export function SalsaChat({ wa, name, free = false, hide = [] }: { wa: string; name?: string; free?: boolean; hide?: string[] }) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { from: "salsa", text: `Halo${name ? `, ${name.split(" ")[0]}` : ""}! Aku Salsa, asisten bantuan EClub. 👋 Lagi cari apa? Ketik saja, nanti aku tunjukkan caranya.` },
  ]);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);

  // Gulir hanya kotak chat ke pesan terbaru (halaman tidak ikut melompat).
  useEffect(() => {
    const el = box.current;
    if (el && msgs.length > 1) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  const ask = (q: string) => {
    const t = q.trim();
    if (!t) return;
    setMsgs((m) => [...m, { from: "user", text: t }, reply(t, free, hide)]);
    setText("");
  };
  const waLink = (q?: string) => `https://wa.me/${wa}?text=${encodeURIComponent(`Halo admin EClub, saya butuh bantuan${q ? `: ${q}` : "."}`)}`;

  return (
    <section id="salsa" className="card overflow-hidden">
      <div className="flex items-center gap-3 bg-gradient-to-r from-brand-deep to-brand px-5 py-4 text-white">
        <SalsaAvatar size={44} />
        <div className="min-w-0">
          <b className="block">Tanya Salsa</b>
          <span className="block text-xs text-white/75">Asisten bantuan EClub · menunjukkan cara memakai fitur</span>
        </div>
      </div>
      <div ref={box} className="max-h-[440px] space-y-3 overflow-y-auto bg-paper/60 p-4">
        {msgs.map((m, i) =>
          m.from === "user" ? (
            <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-sm text-white">{m.text}</div>
          ) : (
            <div key={i} className="flex max-w-[92%] gap-2">
              <SalsaAvatar size={28} className="mt-0.5 ring-1" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="w-fit rounded-2xl rounded-tl-md border border-line bg-white px-3.5 py-2.5 text-sm text-ink">{m.text}</div>
                {m.article && (
                  <div className="rounded-2xl border border-gold/50 bg-white p-3.5 text-sm">
                    <b className="text-heading">{m.article.title}</b>
                    <p className="mt-1 text-muted">{m.article.summary}</p>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink">
                      {m.article.steps.map((s) => <li key={s}>{s}</li>)}
                    </ol>
                    {m.article.tip && <p className="mt-2 rounded-xl bg-gold-soft px-3 py-2 text-xs text-heading">💡 {m.article.tip}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.article.href && <Link href={m.article.href} className="btn-primary !px-3 !py-1.5 text-xs">Buka fiturnya <ArrowRight className="h-3.5 w-3.5" /></Link>}
                      <Link href={`/pusat-informasi/${m.article.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">Baca artikel</Link>
                    </div>
                  </div>
                )}
                {!!m.more?.length && (
                  <div className="space-y-1.5">
                    {m.article && <p className="text-xs text-muted">Mungkin juga:</p>}
                    {m.more.map((a) => (
                      <Link key={a.id} href={`/pusat-informasi/${a.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium text-heading hover:border-brand">
                        {a.title} <ArrowRight className="h-3.5 w-3.5 shrink-0 text-brand" />
                      </Link>
                    ))}
                  </div>
                )}
                {m.ask && i === msgs.length - 1 && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button type="button" onClick={() => setMsgs((x) => [...x, { from: "user", text: "Sudah, terima kasih" }, { from: "salsa", text: "Senang bisa bantu! 😊 Semangat bertumbuh ya." }])} className="rounded-full border border-line bg-white px-3 py-1.5 font-semibold text-heading">👍 Sudah terjawab</button>
                    <a href={waLink(msgs[i - 1]?.text)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line bg-white px-3 py-1.5 font-semibold text-heading">Belum, chat admin</a>
                  </div>
                )}
                {m.wa !== undefined && (
                  <a href={waLink(m.wa)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white">
                    <MessageCircle className="h-4 w-4" /> Chat admin di WhatsApp
                  </a>
                )}
              </div>
            </div>
          ),
        )}
      </div>
      <div className="border-t border-line bg-white p-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {CHIPS.map((c) => (
            <button key={c} type="button" onClick={() => ask(c)} className="shrink-0 rounded-full bg-gold-soft px-3 py-1.5 text-xs font-semibold text-brand">
              {c}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text); }} data-no-busy className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ketik yang Anda cari…" className="input flex-1" aria-label="Pertanyaan untuk Salsa" maxLength={200} />
          <button className="btn-primary !px-4" aria-label="Kirim"><Send className="h-4 w-4" /></button>
        </form>
      </div>
    </section>
  );
}
