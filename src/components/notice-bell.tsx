"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Bell, CheckCheck, Loader2, X } from "lucide-react";
import { myNotices, readAllNoticesNow, readNotice } from "@/app/actions/team";
import type { Notice } from "@/lib/team";
import { safePath } from "@/lib/safe-path";
import { tanggalWib } from "@/lib/format";
import { BackLayer } from "@/lib/back-layer";

export const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  if (m < 1440) return `${Math.round(m / 60)} jam lalu`;
  return tanggalWib(iso);
};

/** Pemberitahuan langganan menampilkan tombolnya, supaya jelas bisa langsung ditekan. */
const payCta = (href: string) => (href.startsWith("/beli/pro") ? "Perpanjang Pro AI" : href.startsWith("/beli/plus") ? "Lanjutkan Plus" : href === "/paket" ? "Lihat langganan" : null);

/**
 * Satu-satunya tampilan daftar pemberitahuan: dipakai di pop-up lonceng dan di halaman Aktivitas.
 * Klik = tandai dibaca + buka halaman tujuan.
 */
/** limit = tampilkan sebagian dulu (belum dibaca + terbaru), sisanya lewat tombol Lihat semua. */
export function NoticeList({ notices, onOpen, limit }: { notices: Notice[]; onOpen?: (wasUnread: boolean) => void; limit?: number }) {
  const router = useRouter();
  const [read, setRead] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [, start] = useTransition();
  if (notices.length === 0) return <p className="py-6 text-center text-sm text-muted">Belum ada pemberitahuan. Nanti kabar tugas, undangan, dan acara muncul di sini.</p>;
  const isUnread = (n: Notice) => !n.read_at && !read.has(n.id);
  const unreadN = notices.filter((n) => !n.read_at).length;
  const pool = onlyUnread ? notices.filter((n) => !n.read_at) : notices;
  const cut = limit && !all && !onlyUnread ? Math.max(limit, Math.min(unreadN, 5)) : pool.length;
  const shown = pool.slice(0, cut);
  return (
    <>
    <div className="flex gap-1.5 pb-2" role="tablist" aria-label="Filter pemberitahuan">
      {([[false, "Semua"], [true, `Belum dibaca${unreadN ? ` (${unreadN})` : ""}`]] as const).map(([v, label]) => (
        <button key={label} type="button" role="tab" aria-selected={onlyUnread === v} onClick={() => setOnlyUnread(v)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${onlyUnread === v ? "bg-brand text-white" : "bg-paper text-heading"}`}>
          {label}
        </button>
      ))}
    </div>
    {onlyUnread && shown.length === 0 && <p className="py-6 text-center text-sm text-muted">Semua sudah dibaca. 🎉</p>}
    <ul className="divide-y divide-line">
      {shown.map((n) => {
        const unread = isUnread(n);
        const href = safePath(n.url, "/tim");
        return (
          <li key={n.id}>
            <Link
              href={href}
              onClick={(e) => {
                e.preventDefault();
                setRead((s) => new Set(s).add(n.id));
                onOpen?.(unread);
                start(async () => {
                  if (unread) await readNotice(n.ids ?? n.id);
                  router.push(href);
                  router.refresh();
                });
              }}
              className={`flex gap-2.5 rounded-xl px-2 py-3 transition active:bg-paper ${unread ? "bg-gold-soft/40" : ""}`}
            >
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${unread ? "bg-brand" : "bg-line"}`} />
              <span className="min-w-0 flex-1 text-sm">
                <b className={`block ${unread ? "text-heading" : "font-semibold text-ink/70"}`}>
                  {n.title}
                  {(n.count ?? 1) > 1 && <span className="ml-1.5 rounded-full bg-paper px-1.5 py-0.5 text-[10px] font-bold text-muted">{n.count}×</span>}
                </b>
                {n.body && <span className="line-clamp-2 block text-muted">{n.body}</span>}
                {payCta(href) && <span className="mt-2 mb-1 flex w-fit items-center gap-1 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white">{payCta(href)} <ArrowRight className="h-3.5 w-3.5" /></span>}
                <span className="block text-[11px] text-muted">{ago(n.created_at)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
    {cut < pool.length && (
      <button type="button" onClick={() => setAll(true)} className="mt-1 w-full rounded-xl py-2 text-sm font-semibold text-brand hover:bg-paper">
        Lihat semua ({pool.length})
      </button>
    )}
    </>
  );
}

/** Tombol lonceng + pop-up (bottom sheet di HP, kotak kecil di laptop). */
export function NoticeBell({ unread, className = "" }: { unread: number; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Notice[] | null>(null);
  const [count, setCount] = useState(unread);
  const [busy, start] = useTransition();

  useEffect(() => setCount(unread), [unread]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    myNotices().then((d) => alive && setList(d)).catch(() => alive && setList([]));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      alive = false;
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const hasUnread = (list ?? []).some((n) => !n.read_at) || count > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`relative grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-heading active:scale-95 ${className}`}
        aria-label={count > 0 ? `Pemberitahuan, ${count} belum dibaca` : "Pemberitahuan"}
      >
        <Bell className="h-4 w-4 text-brand" />
        {count > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-heading">{count > 99 ? "99+" : count}</span>}
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[60] print:hidden" role="dialog" aria-modal="true" aria-label="Pemberitahuan">
          <BackLayer onBack={() => setOpen(false)} />
          <button type="button" aria-label="Tutup" onClick={() => setOpen(false)} className="absolute inset-0 bg-heading/40 backdrop-blur-[2px]" />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl lg:inset-x-auto lg:bottom-auto lg:top-4 lg:left-[272px] lg:max-h-[80vh] lg:w-[400px] lg:rounded-3xl">
            <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line lg:hidden" />
            <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-heading">
                <Bell className="h-5 w-5 text-gold" /> Pemberitahuan
              </h2>
              <div className="flex items-center gap-1">
                {hasUnread && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      start(async () => {
                        await readAllNoticesNow();
                        const now = new Date().toISOString();
                        setList((l) => (l ?? []).map((n) => ({ ...n, read_at: n.read_at ?? now })));
                        setCount(0);
                        router.refresh();
                      })
                    }
                    className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-brand hover:bg-paper disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />} Tandai semua dibaca
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-paper text-heading" aria-label="Tutup">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3">
              {list === null ? (
                <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
                </p>
              ) : (
                <NoticeList
                  notices={list}
                  onOpen={(wasUnread) => {
                    setOpen(false);
                    if (wasUnread) setCount((c) => Math.max(0, c - 1));
                  }}
                />
              )}
            </div>
            <Link href="/tim#pemberitahuan" onClick={() => setOpen(false)} className="m-3 mb-4 rounded-2xl border border-line py-3 text-center text-sm font-semibold text-brand">
              Lihat semua di Aktivitas →
            </Link>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
