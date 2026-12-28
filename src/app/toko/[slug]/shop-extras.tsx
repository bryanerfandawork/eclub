"use client";

import { useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, Share2, Star, X } from "lucide-react";
import { sendReview } from "@/app/actions/shop-profile";
import { Turnstile } from "@/components/turnstile";
import { CopyButton } from "@/components/agenda/copy-button";
import { BackLayer } from "@/lib/back-layer";

/** Hitung klik tanpa menahan pembeli (tetap terkirim walau halaman berpindah ke WhatsApp). */
export function track(shop: string, kind: "wa" | "maps" | "phone" | "link" | "share") {
  try {
    navigator.sendBeacon("/api/toko/klik", new Blob([JSON.stringify({ shop, kind })], { type: "application/json" }));
  } catch {}
}

export function TrackLink({ shop, kind, href, className, children }: { shop: string; kind: "wa" | "maps" | "phone" | "link"; href: string; className?: string; children: React.ReactNode }) {
  const out = /^https?:/i.test(href);
  return <a href={href} {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={() => track(shop, kind)} className={className}>{children}</a>;
}

export function ShareButton({ shop, name, url, className }: { shop: string; name: string; url: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const share = async () => {
    track(shop, "share");
    if (!navigator.share) return setOpen(!open);
    await navigator.share({ title: name, text: `Lihat ${name} di EClub`, url }).catch(() => {});
  };
  return (
    <>
      <button type="button" onClick={share} className={className}><Share2 className="h-5 w-5" /> Bagikan</button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-5" onClick={() => setOpen(false)}>
          <BackLayer onBack={() => setOpen(false)} />
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="font-bold text-heading">Bagikan {name}</p>
            <p className="mb-3 mt-1 break-all text-sm text-muted">{url}</p>
            <div className="flex justify-center gap-2">
              <CopyButton text={url} label="Salin link" />
              <a href={`https://wa.me/?text=${encodeURIComponent(`${name}: ${url}`)}`} target="_blank" rel="noopener noreferrer" className="btn text-white" style={{ background: "#25D366" }}>WhatsApp</a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Galeri foto dengan tampilan besar. */
export function PhotoStrip({ photos }: { photos: { u: string; label: string }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const go = (n: number) => setAt((i) => ((i ?? 0) + n + photos.length) % photos.length);
  return (
    <>
      <div className="no-scrollbar -mx-5 mt-3 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1">
        {photos.map((p, i) => (
          <button key={p.u} type="button" onClick={() => setAt(i)} className="relative aspect-[4/3] w-56 shrink-0 snap-start overflow-hidden rounded-2xl bg-paper sm:w-64">
            <img src={p.u} alt={p.label} loading="lazy" className="h-full w-full object-cover" />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">{p.label}</span>
          </button>
        ))}
      </div>
      {at !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" role="dialog" aria-label="Foto toko" onClick={() => setAt(null)}>
          <BackLayer onBack={() => setAt(null)} />
          <img src={photos[at].u} alt={photos[at].label} className="max-h-[85dvh] max-w-full rounded-2xl" onClick={(e) => e.stopPropagation()} />
          <button type="button" onClick={() => setAt(null)} aria-label="Tutup" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90"><X className="h-5 w-5" /></button>
          {photos.length > 1 && (
            <>
              <button type="button" onClick={(e) => (e.stopPropagation(), go(-1))} aria-label="Foto sebelumnya" className="absolute left-3 grid h-10 w-10 place-items-center rounded-full bg-white/90"><ChevronLeft className="h-5 w-5" /></button>
              <button type="button" onClick={(e) => (e.stopPropagation(), go(1))} aria-label="Foto berikutnya" className="absolute right-3 grid h-10 w-10 place-items-center rounded-full bg-white/90"><ChevronRight className="h-5 w-5" /></button>
            </>
          )}
        </div>
      )}
    </>
  );
}

const WORDS = ["", "Kecewa", "Kurang", "Cukup", "Puas", "Sangat puas"];

/** Form ulasan. Dibuka otomatis dari link di struk / pesan penjual (?ulasan=KODE). */
export function ReviewForm({ shop, slug, code: initial, name: myName }: { shop: string; slug: string; code: string; name: string }) {
  const [open, setOpen] = useState(!!initial);
  const [code, setCode] = useState(initial);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [name, setName] = useState(myName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [tries, setTries] = useState(0);
  if (done) return <p className="mt-4 flex items-center gap-2 rounded-2xl bg-success/10 p-4 text-sm font-semibold text-success"><CheckCircle2 className="h-5 w-5" /> {done}</p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-ghost mt-4"><Star className="h-4 w-4 text-gold" /> Tulis ulasan</button>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!rating) return setErr("Pilih bintang dulu.");
        setBusy(true);
        setErr("");
        const r = await sendReview({ shopId: shop, slug, code, rating, body, name, captcha }).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as { error?: string; updated?: boolean });
        setBusy(false);
        setTries((n) => n + 1);
        if (r.error) return setErr(r.error);
        setDone(r.updated ? "Ulasan Anda diperbarui. Terima kasih!" : "Terima kasih! Ulasan Anda sangat berarti untuk usaha ini.");
      }}
      className="mt-4 space-y-3 rounded-2xl border border-line p-4"
    >
      <p className="font-bold text-heading">Bagaimana pesanan Anda?</p>
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Nilai bintang">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} bintang`} onClick={() => setRating(n)} className="p-1"><Star className={`h-8 w-8 transition ${n <= rating ? "fill-gold text-gold" : "text-line"}`} /></button>
        ))}
        <span className="ml-2 text-sm font-semibold text-muted">{WORDS[rating]}</span>
      </div>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={1000} aria-label="Ulasan" placeholder="Ceritakan singkat (opsional)" className="input" />
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label text-xs" htmlFor="rcode">Kode pesanan</label><input id="rcode" required value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} placeholder="mis. A1B2C3" className="input uppercase" /></div>
        <div><label className="label text-xs" htmlFor="rname">Nama yang tampil</label><input id="rname" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className="input" /></div>
      </div>
      <p className="text-xs text-muted">Kodenya ada di struk atau chat WhatsApp pesanan Anda.</p>
      <Turnstile resetOn={tries} onToken={setCaptcha} />
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{err}</p>}
      <button disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Kirim ulasan"}</button>
    </form>
  );
}
