"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, MessageSquareReply } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { replyReview, reportReview } from "@/app/actions/shop-profile";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { Stars } from "@/components/shop/stars";
import { AiWrite, type AiState } from "@/components/shop/ai-write";
import { toast } from "@/components/toast";
import type { ShopReview } from "@/lib/shop-profile";

export function Reviews({ reviews, ai }: { reviews: ShopReview[]; ai: AiState }) {
  if (!reviews.length)
    return (
      <div className="card p-6 text-center">
        <p className="text-3xl">⭐</p>
        <p className="mt-2 font-bold text-heading">Belum ada ulasan</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">Setelah pesanan Selesai, buka pesanannya lalu tekan &ldquo;Minta ulasan&rdquo;. Struk dari Kasir juga sudah berisi link ulasannya.</p>
        <Link href="/bisnis/pesanan" className="btn-primary mt-4">Buka Pesanan</Link>
      </div>
    );
  return <div className="space-y-4">{reviews.map((r) => <Item key={r.id} r={r} ai={ai} />)}</div>;
}

const REASONS = ["Kata kasar atau SARA", "Bukan pembeli toko ini", "Isinya iklan atau spam", "Berisi data pribadi"];

function Item({ r, ai }: { r: ShopReview; ai: AiState }) {
  const [state, action] = useActionState(replyReview, undefined);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(r.reply ?? "");
  const [report, setReport] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (state?.message) {
      setOpen(false);
      toast(state.message);
    }
  }, [state]);
  return (
    <article className="card p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold text-heading">{r.name}</p>
          <p className="flex items-center gap-2 text-xs text-muted"><Stars n={r.rating} /> {new Date(r.created_at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" })}</p>
        </div>
        {r.hidden ? <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-muted">Disembunyikan admin</span> : r.reported_at ? <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-brand-deep">Sedang diperiksa admin</span> : null}
      </div>
      {r.body && <p className="mt-2 whitespace-pre-line text-sm text-ink">{r.body}</p>}
      {r.reply && !open && <p className="mt-3 whitespace-pre-line rounded-xl bg-paper p-3 text-sm"><b className="text-heading">Balasan Anda:</b> {r.reply}</p>}
      {open ? (
        <form action={action} className="mt-3">
          <input type="hidden" name="id" value={r.id} />
          <textarea name="reply" aria-label="Balasan" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Terima kasih, Kak! Senang bisa…" className="input" />
          <AiWrite ai={ai} kind="reply" text={text} extra={`Ulasan ${r.rating} dari 5 bintang oleh ${r.name}: ${r.body ?? "(tanpa tulisan)"}`} onText={setText} />
          <FormMessage state={state?.error ? state : undefined} />
          <div className="mt-3 flex gap-2"><SubmitButton className="btn-primary">Simpan balasan</SubmitButton><button type="button" onClick={() => setOpen(false)} className="btn-ghost">Batal</button></div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold">
          <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-brand"><MessageSquareReply className="h-4 w-4" /> {r.reply ? "Ubah balasan" : "Balas"}</button>
          {!r.reported_at && !r.hidden && <button type="button" onClick={() => setReport(!report)} className="flex items-center gap-1.5 text-muted hover:text-danger"><Flag className="h-4 w-4" /> Laporkan</button>}
        </div>
      )}
      {report && (
        <div className="mt-3 rounded-xl bg-paper p-3">
          <p className="text-xs text-muted">Pilih alasannya. Admin EClub yang memutuskan. Ulasan jujur tidak dihapus walau bintangnya rendah.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {REASONS.map((x) => (
              <button key={x} type="button" onClick={async () => {
                setReport(false);
                const res = await reportReview(r.id, x).catch(() => ({ error: "Koneksi terputus." }) as { error?: string });
                toast(res.error ?? "Laporan terkirim ke admin EClub.", res.error ? "error" : "ok");
                if (!res.error) router.refresh();
              }} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-heading">{x}</button>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
