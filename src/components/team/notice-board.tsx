"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ImagePlus, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { deleteNotice, noticeReaders, readNotice, remindNotice, saveNotice, uploadNoticePhoto } from "@/app/actions/notice";
import type { FormState } from "@/app/actions/auth";
import { PendingButton } from "@/components/pending-button";
import { SubmitButton } from "@/components/submit-button";
import { shrink } from "@/components/shop/image-upload";
import { toast } from "@/components/toast";
import { FormMessage } from "@/components/ui";
import { tanggalPendek, waktuWib } from "@/lib/format";
import { NOTICE_BODY_MAX, NOTICE_SPANS, NOTICE_TITLE_MAX, noticeUrl, type MyNotice, type Notice, type NoticeMode, type NoticeReader } from "@/lib/notice";
import { safeHref } from "@/lib/safe-path";

type Person = { id: string; name: string };

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const waiting = (n: Notice) => n.must_read && !n.read_at && !n.ended;

/** Papan pengumuman, paling atas di halaman aktivitas (SQL 123). Kosong + bukan pengelola = tidak ditampilkan. */
export function NoticeBoard({ ws, mode, list, manage, owner, people, below, ai, today }: { ws: string; mode: NoticeMode; list: Notice[]; manage: boolean; owner: boolean; people: Person[]; below: boolean; ai: boolean; today: string }) {
  const [form, setForm] = useState<"new" | string | null>(null);
  const [all, setAll] = useState(false);
  const live = list.filter((n) => !n.ended).sort((a, b) => Number(waiting(b)) - Number(waiting(a)));
  const old = list.filter((n) => n.ended);
  // Dibuka dari lonceng / Hari ini: pastikan pengumumannya tidak tersembunyi di "Lihat semua".
  const [target, setTarget] = useState("");
  useEffect(() => {
    const go = () => {
      const id = window.location.hash.startsWith("#pengumuman-") ? window.location.hash.slice(12) : "";
      if (!id) return;
      setTarget(id);
      setAll(true);
      setTimeout(() => document.getElementById(`pengumuman-${id}`)?.scrollIntoView({ block: "center" }), 60);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);

  const write = manage && mode === "on";
  if (mode === "off" || (!list.length && !manage)) return null;
  if (!list.length && mode === "locked")
    return owner ? (
      <Link href="/paket" className="mb-5 flex items-center gap-3 rounded-2xl border border-dashed border-line bg-white p-4 text-sm hover:border-gold">
        <span className="text-2xl">📣</span>
        <span className="min-w-0 flex-1">
          <b className="block text-heading">Papan pengumuman 🔒 Plus</b>
          <span className="block text-xs text-muted">Info penting tampil di HP semua anggota, dan Anda tahu siapa yang belum baca.</span>
        </span>
        <span className="font-semibold text-brand">Lihat ›</span>
      </Link>
    ) : null;

  const unread = live.filter(waiting).length;
  const shown = all ? live : live.slice(0, Math.max(3, unread));
  const item = (n: Notice) =>
    form === n.id ? (
      <li key={n.id} className="py-3">
        <NoticeForm ws={ws} edit={n} people={people} below={below} ai={ai} today={today} close={() => setForm(null)} />
      </li>
    ) : (
      <NoticeItem key={`${n.id}-${n.published_at}`} n={n} ws={ws} focus={target === n.id} onEdit={n.can_edit && n.workspace_id === ws ? () => setForm(n.id) : undefined} />
    );

  return (
    <section id="papan-pengumuman" aria-label="Papan pengumuman" className="mb-5 scroll-mt-24 rounded-2xl border-2 border-gold/60 bg-gold-soft/50 p-4">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-sm font-bold text-heading">
          📣 Papan pengumuman
          {unread > 0 && <span className="ml-1.5 rounded-full bg-danger px-2 py-0.5 text-[11px] text-white">{unread} baru</span>}
        </h2>
        {write && form !== "new" && (
          <button type="button" onClick={() => setForm("new")} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Tulis
          </button>
        )}
      </div>
      {form === "new" && (
        <div className="mt-3">
          <NoticeForm ws={ws} people={people} below={below} ai={ai} today={today} close={() => setForm(null)} />
        </div>
      )}
      {!live.length && form !== "new" && <p className="mt-1 text-xs text-muted">{write ? "Belum ada pengumuman. Info penting untuk tim ditulis di sini, jadi tidak tenggelam di grup WA." : "Belum ada pengumuman baru."}</p>}
      {shown.length > 0 && <ul className="mt-2 space-y-2">{shown.map(item)}</ul>}
      {live.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-2 text-xs font-semibold text-brand">
          Lihat {live.length - shown.length} pengumuman lagi
        </button>
      )}
      {old.length > 0 && (
        <details className="mt-3" open={old.some((n) => n.id === target) || undefined}>
          <summary className="cursor-pointer text-xs font-semibold text-muted">Pengumuman lama ({old.length})</summary>
          <ul className="mt-2 space-y-2">{old.map(item)}</ul>
        </details>
      )}
    </section>
  );
}

function NoticeItem({ n, ws, focus, onEdit }: { n: Notice; ws: string; focus: boolean; onEdit?: () => void }) {
  const need = waiting(n);
  const [opened, setOpened] = useState<boolean | null>(null);
  const open = opened ?? (need || focus);
  const link = safeHref(n.link_url);
  const meta = [
    n.from_name ? `dari ${n.from_name}` : null,
    n.mine ? "Anda" : n.author,
    waktuWib(n.published_at),
    n.edited_at && "diubah",
    n.audience === "some" && (n.targets ? `untuk ${n.targets.length} orang` : "khusus untuk Anda"),
    n.include_children && !n.from_name && "+ tim di bawah",
    n.ends_on && (n.ended ? `berakhir ${tanggalPendek(n.ends_on)}` : `sampai ${tanggalPendek(n.ends_on)}`),
  ].filter(Boolean);
  return (
    <li id={`pengumuman-${n.id}`} data-hash-self className={`scroll-mt-24 rounded-xl border bg-white p-3 ${n.important && !n.ended ? "border-danger/50" : "border-line"} ${focus ? "ring-2 ring-gold" : ""}`}>
      <button type="button" onClick={() => setOpened(!open)} aria-expanded={open} className="flex w-full items-start gap-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold break-words text-heading">
            {n.important && !n.ended && <span className="mr-1.5 rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white">PENTING</span>}
            {n.title}
          </span>
          <span className="block text-[11px] text-muted">{meta.join(" · ")}</span>
        </span>
        {n.must_read && n.read_at && <span className="shrink-0 text-[11px] font-semibold text-success">✓ dibaca</span>}
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-2">
          {n.body && <p className="text-sm break-words whitespace-pre-wrap text-ink">{n.body}</p>}
          {n.photo && (
            <a href={n.photo} target="_blank" rel="noopener noreferrer" className="mt-2 block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={n.photo} alt={`Foto pengumuman: ${n.title}`} loading="lazy" className="max-h-72 w-full rounded-xl bg-paper object-contain" />
            </a>
          )}
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block max-w-full truncate rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-brand hover:border-gold">
              🔗 Buka link
            </a>
          )}
          {need && <ReadButton id={n.id} ws={ws} />}
          {(n.can_edit || n.can_delete) && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-2 text-xs font-semibold">
              {n.can_edit && <Readers n={n} />}
              {onEdit && (
                <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 text-muted hover:text-brand">
                  <Pencil className="h-3.5 w-3.5" /> Ubah
                </button>
              )}
              {n.can_delete && (
                <form action={deleteNotice} data-confirm="Yakin hapus pengumuman ini? Semua anggota tidak bisa melihatnya lagi.">
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="ws" value={ws} />
                  <PendingButton className="inline-flex items-center gap-1 text-muted hover:text-danger">
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </PendingButton>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function ReadButton({ id, ws }: { id: string; ws: string }) {
  return (
    <form action={readNotice} className="mt-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="ws" value={ws} />
      <PendingButton className="w-full rounded-xl bg-success px-4 py-2.5 text-sm font-bold text-white">✓ Sudah baca</PendingButton>
    </form>
  );
}

/** "3 dari 6 sudah baca" → daftar nama, yang belum di atas, dan tombol mengingatkan. */
function Readers({ n }: { n: Notice }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NoticeReader[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const done = n.read_count ?? 0;
  const total = n.total ?? 0;
  if (!total) return <span className="font-normal text-muted">Belum ada anggota lain yang membaca di sini.</span>;
  const show = async () => {
    setOpen(!open);
    if (open) return;
    setErr("");
    try {
      const r = await noticeReaders(n.id);
      if (r) setList(r);
      else setErr("Daftarnya belum bisa dibuka. Coba lagi.");
    } catch {
      setErr("Koneksi terputus. Coba lagi.");
    }
  };
  const remind = async () => {
    setBusy(true);
    try {
      const r = await remindNotice(n.id);
      toast(r.error ?? r.message ?? "", r.error ? "error" : "ok");
      if (!r.error) router.refresh();
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setBusy(false);
  };
  const left = (list ?? []).filter((r) => !r.read_at);
  const read = (list ?? []).filter((r) => r.read_at);
  const name = (r: NoticeReader) => `${r.name}${r.team ? ` (${r.team})` : ""}`;
  return (
    <div className={open ? "w-full" : ""}>
      <button type="button" onClick={show} aria-expanded={open} className={done >= total ? "text-success" : "text-brand"}>
        👁 {done >= total ? `Semua ${total} orang sudah baca` : `${done} dari ${total} sudah baca`} {open ? "▴" : "▾"}
      </button>
      {open && (
        <div className="mt-2 rounded-xl bg-paper p-3 font-normal text-ink">
          {err ? (
            <p className="text-danger">{err}</p>
          ) : !list ? (
            <p className="text-muted">Memuat…</p>
          ) : (
            <>
              {left.length > 0 && (
                <>
                  <p>
                    <b className="text-danger">Belum baca ({left.length}):</b> {left.map(name).join(", ")}
                  </p>
                  {!n.ended && (
                    <button type="button" onClick={remind} disabled={busy} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} 🔔 Ingatkan yang belum baca
                    </button>
                  )}
                  {n.reminded_at && <p className="mt-1 text-[11px] text-muted">Terakhir diingatkan {waktuWib(n.reminded_at)}</p>}
                </>
              )}
              {read.length > 0 && (
                <p className={left.length ? "mt-2" : ""}>
                  <b className="text-success">Sudah baca ({read.length}):</b> {read.map(name).join(", ")}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function NoticeForm({ ws, edit, people, below, ai, today, close }: { ws: string; edit?: Notice; people: Person[]; below: boolean; ai: boolean; today: string; close: () => void }) {
  const [title, setTitle] = useState(edit?.title ?? "");
  const [body, setBody] = useState(edit?.body ?? "");
  const [ends, setEnds] = useState(edit ? (edit.ends_on ?? "") : addDays(today, 7));
  const [to, setTo] = useState<"all" | "some" | "down">(edit?.include_children ? "down" : edit?.audience === "some" ? "some" : "all");
  const [users, setUsers] = useState<string[]>(edit?.targets ?? []);
  const [photo, setPhoto] = useState(edit?.photo_path ?? "");
  const [preview, setPreview] = useState(edit?.photo ?? "");
  const [busy, setBusy] = useState<"" | "photo" | "ai">("");
  const [note, setNote] = useState<{ text: string; pro?: boolean } | null>(null);
  const [state, action] = useActionState<FormState, FormData>(async (s, f) => {
    const res = await saveNotice(s, f);
    if (res?.message) {
      toast(res.message);
      close();
    }
    return res;
  }, undefined);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy("photo");
    setNote(null);
    try {
      const small = await shrink(file);
      const fd = new FormData();
      fd.append("ws", ws);
      fd.append("file", small);
      const r = await uploadNoticePhoto(fd);
      if (r.path) {
        setPhoto(r.path);
        setPreview(URL.createObjectURL(small));
      } else setNote({ text: r.error ?? "Foto gagal diunggah." });
    } catch {
      setNote({ text: "Koneksi terputus. Coba lagi." });
    }
    setBusy("");
  };
  const tidy = async () => {
    setBusy("ai");
    setNote(null);
    try {
      const res = await fetch("/api/ai/pengumuman", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, body }) });
      const j = (await res.json()) as { title?: string; body?: string; error?: string; pro?: boolean };
      if (!res.ok || j.error) setNote({ text: j.error ?? "Belum berhasil. Coba lagi.", pro: j.pro === false });
      else {
        setTitle(j.title ?? title);
        setBody(j.body ?? body);
      }
    } catch {
      setNote({ text: "Koneksi terputus. Coba lagi." });
    }
    setBusy("");
  };
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`;
  const targets: ["all" | "some" | "down", string][] = [["all", "Semua anggota"], ["some", "Pilih orang"], ...(below || to === "down" ? ([["down", "Semua + tim di bawah"]] as ["down", string][]) : [])];

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <input type="hidden" name="ws" value={ws} />
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="photo" value={photo} />
      <input type="hidden" name="ends" value={ends} />
      <input type="hidden" name="to" value={to} />
      {to === "some" && users.map((u) => <input key={u} type="hidden" name="users" value={u} />)}
      <div className="flex items-center justify-between">
        <b className="text-sm text-heading">{edit ? "Ubah pengumuman" : "Pengumuman baru"}</b>
        <button type="button" onClick={close} className="p-1 text-muted" aria-label="Tutup">
          <X className="h-4 w-4" />
        </button>
      </div>
      <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={NOTICE_TITLE_MAX} className="input text-sm" placeholder="Judul, mis. Toko tutup tanggal 25" aria-label="Judul pengumuman" />
      <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={NOTICE_BODY_MAX} className="input text-sm" placeholder="Isi singkat (boleh kosong)" aria-label="Isi pengumuman" />
      {ai && (
        <button type="button" onClick={tidy} disabled={!!busy || (title + body).trim().length < 5} className="inline-flex items-center gap-1.5 rounded-full border border-gold px-3 py-1.5 text-xs font-semibold text-heading disabled:opacity-50">
          {busy === "ai" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} Rapikan dengan AI <span className="font-normal text-muted">Pro AI</span>
        </button>
      )}
      {note && (
        <p className="text-xs text-danger">
          {note.text}{" "}
          {note.pro && (
            <Link href="/paket" className="font-semibold text-brand">
              Lihat Pro AI ›
            </Link>
          )}
        </p>
      )}
      <div>
        <p className="text-xs font-semibold text-heading">Untuk siapa</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {targets.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={to === k} onClick={() => setTo(k)} className={chip(to === k)}>
              {label}
            </button>
          ))}
        </div>
        {to === "some" && (
          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl bg-paper p-2">
            {people.length === 0 && <p className="text-xs text-muted">Belum ada anggota lain.</p>}
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm">
                <input type="checkbox" checked={users.includes(p.id)} onChange={(e) => setUsers((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
                {p.name}
              </label>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold text-heading">Tampil sampai</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {NOTICE_SPANS.map(([label, d]) => {
            const v = d === null ? "" : addDays(today, d);
            return (
              <button key={label} type="button" aria-pressed={ends === v} onClick={() => setEnds(v)} className={chip(ends === v)}>
                {label}
              </button>
            );
          })}
          <input type="date" value={ends} min={today} onChange={(e) => setEnds(e.target.value)} className="input h-8 w-auto py-0 text-xs" aria-label="Tanggal berakhir" />
        </div>
      </div>
      <label className="flex items-start gap-2 rounded-xl bg-danger/5 p-3 text-sm">
        <input type="checkbox" name="important" value="1" defaultChecked={edit?.important} className="mt-0.5" />
        <span>
          <b className="text-heading">Penting</b>
          <span className="block text-xs text-muted">Tampil paling atas, notifikasinya masuk ke HP, dan yang belum baca diingatkan otomatis. Tanpa ini, kabarnya cukup di lonceng dan Hari ini.</span>
        </span>
      </label>
      <div className="flex items-center gap-3">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Foto pengumuman" className="h-14 w-14 rounded-lg object-cover" />
        ) : null}
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-heading">
          {busy === "photo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {photo ? "Ganti foto" : "Tambah foto"}
          <input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {photo && (
          <button
            type="button"
            onClick={() => {
              setPhoto("");
              setPreview("");
            }}
            className="text-xs font-semibold text-muted hover:text-danger"
          >
            Lepas foto
          </button>
        )}
      </div>
      <input name="link" defaultValue={edit?.link_url ?? ""} maxLength={500} className="input text-sm" placeholder="Link (opsional), mis. drive.google.com/…" aria-label="Link" />
      {edit && (
        <label className="flex items-center gap-2 text-xs text-heading">
          <input type="checkbox" name="reread" value="1" /> Isinya berubah, minta semua orang membaca ulang
        </label>
      )}
      <p className="text-[11px] text-muted">
        Hanya untuk info. Perlu dikerjakan? <Link href={`/tim/${ws}?tab=tugas`} className="font-semibold text-brand">Buat Tugas</Link>. Ada jam kumpulnya?{" "}
        <Link href={`/tim/acara?ws=${ws}#baru`} className="font-semibold text-brand">Buat Acara</Link>.
      </p>
      <FormMessage state={state?.error ? state : undefined} />
      <SubmitButton className="btn-primary w-full" pendingText="Mengirim…">
        {edit ? "Simpan" : "Umumkan"}
      </SubmitButton>
    </form>
  );
}

/** Kartu di Hari ini: pengumuman yang belum dibaca dari semua aktivitas. Yang sudah dibaca hilang sendiri. */
export function NoticeToday({ items }: { items: MyNotice[] }) {
  if (!items.length) return null;
  const row = (n: MyNotice) => (
    <li key={n.id} className={`rounded-xl border bg-white p-3 ${n.important ? "border-danger/50" : "border-line"}`}>
      <Link href={noticeUrl(n.via, n.id)} className="block">
        <span className="block text-sm font-bold break-words text-heading">
          {n.important && <span className="mr-1.5 rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white">PENTING</span>}
          {n.title}
        </span>
        {n.body && <span className="mt-0.5 line-clamp-3 block text-sm break-words whitespace-pre-line text-ink">{n.body}</span>}
        <span className="mt-0.5 block text-[11px] text-muted">
          📁 {n.ws_name} · {waktuWib(n.published_at)}
          {(n.has_photo || n.has_link || (n.body?.length ?? 0) > 140) && <b className="text-brand"> · Lihat lengkap{n.has_photo ? " + foto" : ""} ›</b>}
        </span>
      </Link>
      <ReadButton id={n.id} ws={n.via} />
    </li>
  );
  return (
    <section id="pengumuman" aria-label="Pengumuman tim" className="scroll-mt-24 rounded-2xl border-2 border-gold/60 bg-gold-soft/50 p-4">
      <h2 className="text-sm font-bold text-heading">📣 Pengumuman untuk Anda ({items.length})</h2>
      <ul className="mt-2 space-y-2">{items.slice(0, 2).map(row)}</ul>
      {items.length > 2 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-semibold text-brand">Lihat {items.length - 2} lagi</summary>
          <ul className="mt-2 space-y-2">{items.slice(2).map(row)}</ul>
        </details>
      )}
    </section>
  );
}
