"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { deleteShopPost, saveShopPost } from "@/app/actions/shop-profile";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { SingleImage } from "@/components/shop/image-upload";
import { AiWrite, type AiState } from "@/components/shop/ai-write";
import { POST_KIND, postDates, postLive, type PostKind, type ShopPost } from "@/lib/shop-profile";

/** Kabar, promo, dan acara toko. */
export function Posts({ posts, today, ai, shopName }: { posts: ShopPost[]; today: string; ai: AiState; shopName: string }) {
  const [edit, setEdit] = useState<ShopPost | "new" | null>(posts.length ? null : "new");
  return (
    <div className="space-y-4">
      {edit ? (
        <PostForm key={edit === "new" ? "new" : edit.id} post={edit === "new" ? null : edit} ai={ai} shopName={shopName} onClose={() => setEdit(null)} />
      ) : (
        <button type="button" onClick={() => setEdit("new")} className="btn-primary w-full sm:w-auto"><Plus className="h-4 w-4" /> Tulis kabar baru</button>
      )}
      {posts.map((p) => {
        const live = postLive(p, today);
        return (
          <article key={p.id} className={`card flex gap-3 p-4 ${live ? "" : "opacity-60"}`}>
            {p.photo && <img src={p.photo} alt="" className="h-16 w-28 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-brand">{POST_KIND[p.kind].emoji} {POST_KIND[p.kind].label}{postDates(p) && <span className="font-normal text-muted"> · {postDates(p)}</span>}</p>
              <p className="font-bold text-heading">{p.title}</p>
              {p.body && <p className="line-clamp-2 text-sm text-muted">{p.body}</p>}
              <p className={`mt-1 text-xs font-semibold ${live ? "text-success" : "text-muted"}`}>{live ? "Sedang tayang" : "Sudah berakhir, tidak tampil di etalase"}</p>
            </div>
            <div className="flex flex-col gap-1">
              <button type="button" onClick={() => setEdit(p)} aria-label="Ubah kabar" className="p-1.5 text-muted hover:text-heading"><Pencil className="h-4 w-4" /></button>
              <form action={deleteShopPost} data-confirm="Yakin hapus kabar ini?"><input type="hidden" name="id" value={p.id} /><button aria-label="Hapus kabar" className="p-1.5 text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button></form>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function PostForm({ post, ai, shopName, onClose }: { post: ShopPost | null; ai: AiState; shopName: string; onClose: () => void }) {
  const [state, action] = useActionState(saveShopPost, undefined);
  const [kind, setKind] = useState<PostKind>(post?.kind ?? "news");
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [photo, setPhoto] = useState(post?.photo ?? "");
  const [starts, setStarts] = useState(post?.starts_on ?? "");
  const [ends, setEnds] = useState(post?.ends_on ?? "");
  useEffect(() => {
    if (state?.message) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form action={action} className="card space-y-4 p-5 lg:p-6">
      <div className="flex items-center justify-between"><h2 className="font-bold text-heading">{post ? "Ubah kabar" : "Kabar baru untuk pembeli"}</h2><button type="button" onClick={onClose} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full bg-paper"><X className="h-4 w-4" /></button></div>
      {post && <input type="hidden" name="id" value={post.id} />}
      <input type="hidden" name="kind" value={kind} />
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(POST_KIND) as PostKind[]).map((k) => <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-xl border px-2 py-2.5 text-sm font-bold transition ${kind === k ? "border-brand bg-brand/5 text-brand ring-2 ring-brand/15" : "border-line text-heading"}`}>{POST_KIND[k].emoji} {POST_KIND[k].label}</button>)}
      </div>
      <div><label className="label" htmlFor="ptitle">Judul</label><input id="ptitle" name="title" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={POST_KIND[kind].hint} className="input" /></div>
      <div>
        <label className="label" htmlFor="pbody">Isi (opsional)</label>
        <textarea id="pbody" name="body" rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} className="input" />
        <AiWrite ai={ai} kind="post" text={body || title} extra={`Toko: ${shopName}. Jenis: ${POST_KIND[kind].label}. Judul: ${title}`} onText={setBody} />
      </div>
      <div><p className="label">Foto (opsional)</p><div className="max-w-xs"><SingleImage name="photo" value={photo} onChange={setPhoto} shape="post" hint="Tambah foto" /></div></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="starts_on">Mulai (opsional)</label><input id="starts_on" type="date" name="starts_on" value={starts} onChange={(e) => setStarts(e.target.value)} className="input" /></div>
        <div><label className="label" htmlFor="ends_on">Berakhir (opsional)</label><input id="ends_on" type="date" name="ends_on" min={starts || undefined} value={ends} onChange={(e) => setEnds(e.target.value)} className="input" /></div>
      </div>
      <p className="text-xs text-muted">Setelah tanggal berakhir, kabar hilang sendiri dari etalase.</p>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full sm:w-48">{post ? "Simpan" : "Tayangkan"}</SubmitButton>
    </form>
  );
}
