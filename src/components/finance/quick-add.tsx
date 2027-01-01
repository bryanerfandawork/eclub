"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useActionState } from "@/lib/action-state";
import { cheerToast, toast } from "@/components/toast";
import { createPortal } from "react-dom";
import { Plus, X, ArrowRight } from "lucide-react";
import { markNoTx, saveTx } from "@/app/actions/finance";
import { MOVE, PASS, catInfo, catList, isEntrusted, isFlow, isPass, linkedHref, scopeCats, TRANSFERS, WALLET_LABEL, type Book, type CustomCat, type TxKind, type Wallet } from "@/lib/finance";
import { CategoryQuickNew } from "./category-new";
import type { Draft } from "@/lib/fin-parse";
import { AssistantBubble, SmartBar, UserBubble } from "./smart-bar";
import { BatchSheet, buildGroups, type Group } from "./batch-sheet";
import Link from "next/link";
import { earmarked, freeBalance, pocketName, providerOf, type Pocket, type PocketType } from "@/lib/pockets";
import { DEFAULT_TEASER } from "@/lib/assistant-config";
import { PocketBadge } from "./pocket-badge";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/app/actions/auth";
import { DriveField } from "@/components/drive-field";
import { DRIVE_FOLDER, getLastReceipt } from "@/lib/drive";
import { BackLayer } from "@/lib/back-layer";
import { SetAsideForm } from "@/components/dreams/set-aside";
import { shares } from "@/lib/dream-daily";

/** book: "" = Pribadi, id buku, atau (sebelum SQL 029) "personal"/"business". */
export type QuickPreset = { kind?: TxKind; wallet?: Wallet; category?: string; book?: string; amount?: number; pocket_id?: string | null; date?: string; note?: string; detail?: string | null; source?: "scan" | "chat"; step?: string; said?: string; pay_personal?: string | null; edit?: string; proof_url?: string | null; to_pocket_id?: string | null; /** Hasil bacaan kalimat: pindah dana ini pinjaman ke usaha. */ loan?: boolean; /** Kantong pribadi boleh dipasang/dilepas (catatan milik saya). */ mine?: boolean; /** Terhubung ke investasi/tagihan: nominal & kategori dikunci. */ locked?: boolean };
const EVENT = "eclub:catat";

/** Buka lembar "Catat" dari mana saja (tombol petunjuk, kartu kosong, dll). */
export function openQuickAdd(preset: QuickPreset = {}) {
  send(new CustomEvent(EVENT, { detail: preset }));
}

// Halaman tampil bertahap: tombol Catat bisa ditekan sebelum lembarnya selesai dimuat. Ketukan itu disimpan,
// lalu dibuka begitu lembarnya siap (paling lama 15 detik, supaya tidak terbuka tiba-tiba di halaman lain).
let sheets = 0;
let waiting: { e: CustomEvent; at: number; path: string } | null = null;
function send(e: CustomEvent) {
  if (sheets) window.dispatchEvent(e);
  else waiting = { e, at: Date.now(), path: location.pathname };
}

const DRAFTS_EVENT = "eclub:catat-drafts";

/** Buka lembar "Catat" berisi hasil bacaan (mis. dari Asisten Pro AI): tinggal dicek lalu disimpan. */
export function openQuickAddDrafts(drafts: Draft[], said?: string, src: "scan" | "chat" = "chat") {
  send(new CustomEvent(DRAFTS_EVENT, { detail: { drafts, said, src } }));
}

export function CatatButton({ preset, className, children }: { preset?: QuickPreset; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={() => openQuickAdd(preset)} className={className}>
      {children}
    </button>
  );
}

function jakarta(offset: number) {
  return new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export type DreamOpt = { id: string; title: string; /** Sisa dana yang dibutuhkan. 0 atau kosong = tidak ditawari saat uang masuk. */ left?: number };
/** Uang pribadi yang baru dicatat masuk, untuk ajakan "sisihkan untuk mimpi". */
export type Income = { amount: number; pocket: string };
const ASIDE_KEY = "eclub_sisih_hari";
const NO_CATS: CustomCat[] = [];

export function QuickAdd({ defaultWallet, defaultBook, pockets = [], books = [], plus = false, fab = true, dreams = [], teaser = DEFAULT_TEASER, custom = NO_CATS, askNone = null }: { defaultWallet: Wallet; defaultBook?: string; pockets?: Pocket[]; books?: Book[]; plus?: boolean; fab?: boolean; dreams?: DreamOpt[]; teaser?: string[]; custom?: CustomCat[]; /** Uang hari ini belum dilaporkan: tawarkan "tidak ada uang masuk atau keluar". */ askNone?: "kosong" | "lain" | null }) {
  const [open, setOpen] = useState(false);
  // Kategori sendiri (SQL 112). Kategori yang baru dibuat dari lembar Catat langsung masuk ke sini.
  const [cats, setCats] = useState<CustomCat[]>(custom);
  useEffect(() => setCats(custom), [custom]);
  const addCat = (c: CustomCat) => setCats((xs) => [...xs.filter((x) => x.id !== c.id), c]);
  const [preset, setPreset] = useState<QuickPreset>({});
  const [n, setN] = useState(0); // reset form setiap kali dibuka
  const [queue, setQueue] = useState<QuickPreset[]>([]);
  const active = books.filter((b) => b.status === "active");
  const groupOf = (d: Draft) => {
    const p = pockets.find((x) => x.id === d.pocket_id);
    if (active.length) return p ? (p.book_id ?? "") : (d.book_id ?? "");
    return d.wallet;
  };
  const toPreset = (d: Draft, src: "scan" | "chat", i: number, total: number, said?: string): QuickPreset => ({
    kind: d.kind,
    category: d.category,
    wallet: d.wallet,
    book: groupOf(d),
    amount: d.amount,
    pocket_id: d.pocket_id,
    to_pocket_id: d.to_pocket_id ?? null,
    loan: d.loan,
    date: d.date,
    note: d.note,
    pay_personal: d.pay_personal ?? null,
    source: src,
    step: total > 1 ? `${i + 1} dari ${total}` : undefined,
    said,
  });
  // Beberapa transaksi sekaligus: tampil sebagai daftar dengan "Simpan semua".
  const [batch, setBatch] = useState<{ drafts: Draft[]; src: "scan" | "chat"; said?: string } | null>(null);
  const [extra, setExtra] = useState<{ special: Draft[]; rest: Draft[]; src: "scan" | "chat"; said?: string } | null>(null);
  const [showExtra, setShowExtra] = useState(true);
  /** Buka satu bagian dari daftar pisahan; sisanya muncul lagi setelah bagian ini tersimpan. */
  const openPart = (list: Draft[]) => {
    if (!extra) return;
    const rest = { ...extra, special: extra.special.filter((d) => !list.includes(d)), rest: extra.rest.filter((d) => !list.includes(d)) };
    const { src, said } = extra;
    setExtra(rest.special.length + rest.rest.length ? rest : null);
    setShowExtra(false);
    onDrafts(list, src, said);
  };
  // Ketik "jajan anak 20rb": bila namanya cocok dengan kategori sendiri, langsung pakai kategori itu.
  const withCustom = (list: Draft[]) =>
    list.map((d) => {
      if (d.category !== "lain" && d.category !== "operasional") return d;
      const g = groupOf(d);
      const scope = active.some((b) => b.id === g) ? g : null;
      const text = `${d.note ?? ""}`.toLowerCase();
      const hit = scopeCats(cats, scope).find((c) => c.key.startsWith("x_") && !c.hidden && c.kind === d.kind && c.wallet === d.wallet && !!c.label && text.includes(c.label.toLowerCase()));
      return hit ? { ...d, category: hit.key } : d;
    });
  const onDrafts = (raw: Draft[], src: "scan" | "chat", said?: string) => {
    // Pindah dana / modal / pinjaman / utang-piutang: dicatat satu per satu, tidak ikut "Simpan semua".
    const special = raw.filter((d) => d.go || d.kind === "transfer");
    if (special.length && (raw.length > 1 || special[0].go)) {
      setShowExtra(true);
      setExtra({ special, rest: raw.filter((d) => !special.includes(d)), src, said });
      return;
    }
    const list = withCustom(raw);
    if (list.length > 1) {
      setBatch({ drafts: list, src, said });
      setN((x) => x + 1);
      return;
    }
    oneByOne(list, src, said);
  };
  const onDraftsRef = useRef(onDrafts);
  onDraftsRef.current = onDrafts;
  const oneByOne = (list: Draft[], src: "scan" | "chat", said?: string) => {
    setBatch(null);
    const all = list.map((d, i) => toPreset(d, src, i, list.length, said));
    setQueue(all.slice(1));
    setPreset(all[0]);
    setN((x) => x + 1);
  };
  const [aside, setAside] = useState<Income | null>(null);
  // Uang kecil paling mudah disisihkan tepat saat uangnya datang. Ditawarkan paling banyak sekali sehari.
  const offer = (income?: Income) => {
    const d = dreams[0];
    if (!income?.pocket || !d?.left || !shares(income.amount, d.left).length) return false;
    try {
      if (localStorage.getItem(ASIDE_KEY) === jakarta(0)) return false;
      localStorage.setItem(ASIDE_KEY, jakarta(0));
    } catch {
      return false;
    }
    setAside(income);
    return true;
  };
  const done = (income?: Income) => {
    if (queue.length) {
      setPreset(queue[0]);
      setQueue(queue.slice(1));
      setN((x) => x + 1);
    } else if (extra) {
      setBatch(null);
      setShowExtra(true);
    } else if (!offer(income)) {
      if (income) cheerToast("uang");
      setOpen(false);
    }
  };

  useEffect(() => {
    const h = (e: Event) => {
      setPreset((e as CustomEvent<QuickPreset>).detail ?? {});
      setQueue([]);
      setBatch(null);
      setExtra(null);
      setAside(null);
      setN((x) => x + 1);
      setOpen(true);
    };
    const hd = (e: Event) => {
      const { drafts, said, src } = (e as CustomEvent<{ drafts: Draft[]; said?: string; src?: "scan" | "chat" }>).detail ?? { drafts: [] };
      if (!drafts?.length) return;
      setExtra(null);
      setAside(null);
      onDraftsRef.current(drafts, src ?? "chat", said);
      setOpen(true);
    };
    window.addEventListener(EVENT, h);
    window.addEventListener(DRAFTS_EVENT, hd);
    sheets++;
    const w = waiting;
    waiting = null;
    if (w && Date.now() - w.at < 15_000 && w.path === location.pathname) window.dispatchEvent(w.e);
    return () => {
      sheets--;
      window.removeEventListener(EVENT, h);
      window.removeEventListener(DRAFTS_EVENT, hd);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {fab && <button
        type="button"
        onClick={() => openQuickAdd({})}
        className="fixed bottom-[112px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-brand px-6 py-3.5 font-semibold text-white shadow-lift transition hover:bg-brand-soft active:scale-95 lg:right-28 lg:bottom-8 lg:left-auto lg:translate-x-0 print:hidden"
      >
        <Plus className="h-5 w-5 text-gold" strokeWidth={2.5} /> Catat
      </button>}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center" onClick={() => setOpen(false)}>
            <BackLayer onBack={() => setOpen(false)} />
            <div onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-lift sm:rounded-3xl sm:p-6">
              {aside ? (
                <AsideSheet income={aside} dream={dreams[0]} pocket={pockets.find((p) => p.id === aside.pocket)} onClose={() => setOpen(false)} />
              ) : extra && showExtra ? (
                <SplitList said={extra.said} special={extra.special} rest={extra.rest.length} onPick={(d) => openPart([d])} onRest={() => openPart(extra.rest)} onGo={() => setOpen(false)} onClose={() => { setExtra(null); setBatch(null); setOpen(false); }} />
              ) : batch ? (
                <BatchSheet key={n} drafts={batch.drafts} said={batch.said} source={batch.src} books={active} pockets={pockets} custom={cats} groupOf={groupOf} onClose={() => { setBatch(null); setExtra(null); setOpen(false); }} onDone={done} onForm={(d) => oneByOne(d, batch.src, batch.said)} />
              ) : (
              <Sheet key={n} preset={preset} defaultWallet={defaultWallet} defaultBook={defaultBook} pockets={pockets} books={active} plus={plus} dreams={dreams} teaser={teaser} custom={cats} onCat={addCat} onDone={done} onClose={() => { setQueue([]); setExtra(null); setOpen(false); }} onDrafts={onDrafts} left={queue.length} top={askNone && !Object.keys(preset).length && <NoMoney more={askNone === "lain"} onDone={() => setOpen(false)} />} />
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Setelah uang masuk tersimpan: sisihkan sedikit untuk mimpi utama, atau lewati. */
function AsideSheet({ income, dream, pocket, onClose }: { income: Income; dream?: DreamOpt; pocket?: Pocket; onClose: () => void }) {
  const list = shares(income.amount, dream?.left ?? 0);
  if (!dream || !pocket || !list.length) return null;
  return (
    <div>
      <p className="text-3xl" aria-hidden>🐷</p>
      <h2 className="mt-2 text-lg font-bold text-heading">Sisihkan sedikit untuk {dream.title}?</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Uang masuk {rp(income.amount)} sudah tercatat.</p>
      <SetAsideForm dream={dream.id} options={list.map((s) => ({ amount: s.amount, hint: `${s.pct}%` }))} first={list[Math.min(1, list.length - 1)].amount} pocket={{ id: pocket.id, name: pocketName(pocket) }} onLater={onClose} onDone={() => { toast("Mimpi Anda selangkah lebih dekat ✨"); onClose(); }} />
    </div>
  );
}

/** Hari tanpa uang masuk atau keluar: satu ketukan, laporan uang hari ini terisi. */
function NoMoney({ more, onDone }: { /** Sudah ada uang yang tercatat otomatis, misalnya dari kasir. */ more: boolean; onDone: () => void }) {
  const [busy, start] = useTransition();
  return (
    <button
      type="button"
      data-no-busy
      disabled={busy}
      onClick={() =>
        start(async () => {
          try {
            await markNoTx(new FormData());
          } catch {
            return toast("Koneksi terputus. Coba lagi.", "error");
          }
          onDone();
          toast(more ? "Tercatat: tidak ada uang lain hari ini 🥛" : "Tercatat: hari ini tidak ada uang masuk atau keluar 🥛");
        })
      }
      className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line px-4 py-2.5 text-sm font-semibold text-heading hover:bg-paper disabled:opacity-60"
    >
      🥛 {busy ? "Menyimpan..." : more ? "Uang dari kasir atau tugas sudah tercatat. Tidak ada uang lain hari ini" : "Tidak ada uang masuk atau keluar hari ini"}
    </button>
  );
}

/** Kalimat berisi pindah dana / utang-piutang: tiap bagian dibuka ke tempat yang benar, supaya tidak tercatat sebagai pengeluaran. */
function SplitList({ said, special, rest, onPick, onRest, onGo, onClose }: { said?: string; special: Draft[]; rest: number; onPick: (d: Draft) => void; onRest: () => void; onGo: () => void; onClose: () => void }) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-heading">Catat transaksi</h2>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="space-y-2 rounded-3xl bg-gold-soft/40 p-3 ring-1 ring-gold/40">
        {said && <UserBubble>{said}</UserBubble>}
        {special.map((d, i) => (
          <AssistantBubble key={i}>
            <b>{d.note || "Pindah dana"} · {rp(d.amount)}</b>
            <span className="mt-0.5 block text-muted">{d.go ? d.go.text : "Ini pindah dana, bukan pemasukan atau pengeluaran."}</span>
            {d.go ? (
              <Link href={d.go.href} onClick={onGo} className="mt-2 inline-block rounded-full bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand ring-1 ring-brand/30">Catat di sana ›</Link>
            ) : (
              <button type="button" onClick={() => onPick(d)} className="mt-2 block rounded-full bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand ring-1 ring-brand/30">Catat pindah dana ›</button>
            )}
          </AssistantBubble>
        ))}
        {rest > 0 && (
          <AssistantBubble>
            Ada {rest} transaksi biasa.
            <button type="button" onClick={onRest} className="mt-2 block rounded-full bg-success/10 px-3 py-1.5 text-xs font-bold text-success ring-1 ring-success/30">Catat {rest} transaksi ›</button>
          </AssistantBubble>
        )}
      </div>
    </div>
  );
}

const KINDS: { k: TxKind; label: string }[] = [
  { k: "out", label: "Pengeluaran" },
  { k: "in", label: "Pemasukan" },
  { k: "transfer", label: "Pindah dana" },
];

function PocketPick({ label, list, value, onChange, always = false, nameOf = (p) => p.name }: { label: string; list: Pocket[]; value: string; onChange: (id: string) => void; always?: boolean; nameOf?: (p: Pocket) => string }) {
  if (list.length < (always ? 1 : 2)) return null;
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs font-medium text-muted">{label}</p>
      <div className="flex flex-wrap gap-2">
        {list.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={`flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition ${value === p.id ? "border-brand bg-brand/5 text-heading" : "border-line text-ink hover:bg-paper"}`}
          >
            <PocketBadge type={p.type} provider={p.provider} size={26} /> {nameOf(p)}
          </button>
        ))}
      </div>
    </div>
  );
}

const rp = (n: number) => `Rp${Math.max(0, n).toLocaleString("id-ID")}`;

/** Deretan kantong di bawah pilihan dompet. Gratis: bank/e-wallet tampil terkunci (pop-up Plus). Plus: kantong sendiri + tambah. */
function WalletPockets({ list, value, onChange, plus, onLocked, teaserKeys }: { list: Pocket[]; value: string; onChange: (id: string) => void; plus: boolean; onLocked: () => void; teaserKeys: string[] }) {
  const used = new Set(list.map((p) => p.provider));
  const teaser = plus ? [] : teaserKeys.filter((k) => !used.has(k) && providerOf(k));
  return (
    <div className="mt-3 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {list.length === 0 && (
        <span className="flex shrink-0 items-center gap-2 rounded-full border border-brand bg-brand/5 py-1 pr-3 pl-1 text-sm font-semibold text-heading">
          <PocketBadge type="cash" provider={null} size={26} /> Uang tunai
        </span>
      )}
      {list.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChange(p.id)}
          className={`flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition ${value === p.id ? "border-brand bg-brand/5 text-heading" : "border-line text-ink hover:bg-paper"}`}
        >
          <PocketBadge type={p.type} provider={p.provider} size={26} /> {pocketName(p)}
          {earmarked(p) > 0 && <span title="Ada tabungan mimpi">🐷</span>}
        </button>
      ))}
      {teaser.map((k) => {
        const pv = providerOf(k)!;
        return (
          <button key={k} type="button" onClick={onLocked} className="flex shrink-0 items-center gap-2 rounded-full border border-dashed border-line py-1 pr-3 pl-1 text-sm font-semibold text-muted opacity-70 grayscale hover:opacity-100">
            <PocketBadge type={pv.type} provider={k} size={26} /> {pv.label} <span className="text-[10px]">🔒</span>
          </button>
        );
      })}
      {plus && (
        <Link href="/keuangan/kantong" className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-line px-3 py-1.5 text-sm font-semibold text-brand hover:border-gold">
          <Plus className="h-4 w-4" /> Tambahkan kantong lain
        </Link>
      )}
    </div>
  );
}

function Upsell({ onClose, teaser, chat = false }: { onClose: () => void; teaser: string[]; chat?: boolean }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm animate-rise rounded-3xl bg-white p-5 text-center shadow-lift">
        {chat ? (
          <>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand text-2xl">🧾</div>
            <p className="mt-4 text-lg font-bold text-heading">Foto nota, langsung tercatat</p>
            <p className="mt-1 text-sm text-muted">
              Dengan <b className="text-heading">EClub Pro AI</b>, cukup foto struk belanja: setiap barang terinci sendiri (nama, jumlah, harga, kategori), tinggal centang lalu simpan sekaligus. Di Pro AI Anda juga bisa cerita atau kirim pesan suara, lalu AI yang mencatat dan menyusun rencana. Semua fitur Plus sudah termasuk.
            </p>
          </>
        ) : (
        <>
        <div className="flex justify-center gap-1.5">
          {teaser.filter((k) => providerOf(k)).slice(0, 6).map((k) => (
            <PocketBadge key={k} type={providerOf(k)!.type as PocketType} provider={k} size={34} />
          ))}
        </div>
        <p className="mt-4 text-lg font-bold text-heading">Pisahkan uang per kantong</p>
        <p className="mt-1 text-sm text-muted">
          Dengan <b className="text-heading">EClub Plus</b>, catat uang di setiap tempatnya: tunai, BCA, BRI, Mandiri, DANA, ShopeePay, atau kantong buatan Anda sendiri. Saldo tiap kantong selalu cocok dengan aslinya, plus bisa pindah antar kantong, grafik 6 bulan, dan ekspor Excel.
        </p>
        </>
        )}
        <Link href={chat ? "/paket#pro-ai" : "/paket"} className="btn-primary mt-4 w-full py-3">
          {chat ? "Lihat EClub Pro AI" : "Upgrade ke Plus"}
        </Link>
        <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-sm font-semibold text-muted">
          Nanti saja
        </button>
      </div>
    </div>
  );
}

/**
 * Isian Catat yang belum disimpan (Ridha, 21 Des 2026): di laptop, geser "kembali" atau klik di luar lembar
 * tidak lagi menghapus isian. Isian hanya hilang saat tanda silang (X) ditekan atau setelah tersimpan.
 */
const DRAFT_KEY = "eclub_catat_draft";
type SheetDraft = { at: number; kind: TxKind; group: string; category: string; amount: string; day: "0" | "-1" | "custom"; custom: string; note: string; detail: string; pocket: string; pay?: string };
function readDraft(): SheetDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as SheetDraft | null;
    if (!d || Date.now() - d.at > 3 * 86_400_000) return null;
    return d;
  } catch {
    return null;
  }
}
const clearDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
};

function Sheet({ preset, defaultWallet, defaultBook, pockets, books, plus, dreams, teaser, custom: userCats, onCat, onDone, onClose, onDrafts, left, top }: { preset: QuickPreset; defaultWallet: Wallet; defaultBook?: string; pockets: Pocket[]; books: Book[]; plus: boolean; dreams: DreamOpt[]; teaser: string[]; custom: CustomCat[]; onCat: (c: CustomCat) => void; onDone: (income?: Income) => void; onClose: () => void; onDrafts: (d: Draft[], src: "scan" | "chat", said?: string) => void; left: number; /** Pilihan "tidak ada uang hari ini", hanya pada lembar yang dibuka kosong (Ridha, 31 Des 2026). */ top?: React.ReactNode }) {
  const groups: Group[] = buildGroups(books, pockets);
  // Catatan baru biasa (bukan ubah / hasil foto nota / cerita) boleh dipulihkan dari isian yang tertinggal.
  const draftable = !preset.edit && !preset.source && !preset.step && !preset.amount;
  const [restored] = useState<SheetDraft | null>(() => {
    if (!draftable || typeof window === "undefined") return null;
    const d = readDraft();
    return d && groups.some((x) => x.key === d.group) ? d : null;
  });
  if (restored) preset = { ...preset, kind: restored.kind, book: restored.group, category: restored.category || undefined, note: restored.note, detail: restored.detail || null, pocket_id: restored.pocket || null, pay_personal: restored.pay || null, date: restored.day === "custom" ? restored.custom : undefined };
  const [restoredNote, setRestoredNote] = useState(!!restored);
  const bookName = (id?: string | null) => books.find((b) => b.id === id)?.name;
  const nameOf = (p: Pocket) => (p.book_id && books.length > 1 ? `${pocketName(p)} · ${bookName(p.book_id)}` : pocketName(p));
  const managed = new Set(books.filter((b) => b.role !== "recorder").map((b) => b.id));
  const movable = pockets.filter((p) => !p.book_id || managed.has(p.book_id));
  const initialGroup = (() => {
    if (preset.book !== undefined && groups.some((g) => g.key === preset.book)) return preset.book;
    const w = preset.wallet ?? defaultWallet;
    if (!books.length) return w;
    if (defaultBook !== undefined && groups.some((g) => g.key === defaultBook) && (!preset.wallet || groups.find((g) => g.key === defaultBook)?.wallet === preset.wallet)) return defaultBook;
    return groups.find((g) => g.wallet === w && (w === "personal" ? g.key === "" : true))?.key ?? "";
  })();
  const [upsell, setUpsell] = useState<boolean | "chat">(false);
  const [dreamId, setDreamId] = useState(dreams[0]?.id ?? "");
  const [dreamMode, setDreamMode] = useState<"" | "for" | "other">("");
  const [dreamPick, setDreamPick] = useState("");
  const [kind, setKind] = useState<TxKind>(preset.kind ?? "out");
  const [group, setGroup] = useState(initialGroup);
  const g = groups.find((x) => x.key === group) ?? groups[0];
  const wallet = g.wallet;
  const [category, setCategory] = useState(preset.category ?? "");
  const [amount, setAmount] = useState(restored?.amount ?? (preset.amount ? preset.amount.toLocaleString("id-ID") : ""));
  const presetDay = restored?.day ?? (!preset.date || preset.date === jakarta(0) ? "0" : preset.date === jakarta(-1) ? "-1" : "custom");
  const [day, setDay] = useState<"0" | "-1" | "custom">(presetDay);
  const [custom, setCustom] = useState(preset.date ?? jakarta(0));
  const [noteText, setNoteText] = useState(preset.note ?? "");
  // Catatan panjang (deskripsi), terpisah dari keterangan singkat.
  const [detailOpen, setDetailOpen] = useState(!!preset.detail);
  const [detailText, setDetailText] = useState(preset.detail ?? "");
  const [proofOpen, setProofOpen] = useState(!!preset.proof_url || preset.source === "scan");
  const [receiptFile] = useState(() => (preset.source === "scan" ? getLastReceipt() : null));
  const [state, action] = useActionState<FormState, FormData>(saveTx, {});
  const first = (w: Wallet) => (w === "personal" ? groups.find((x) => x.wallet === "personal")?.pockets[0]?.id : movable.find((p) => p.wallet === w)?.id) ?? "";
  const [pocket, setPocket] = useState(preset.pocket_id && (preset.edit || g.pockets.some((p) => p.id === preset.pocket_id)) ? preset.pocket_id : (g.pockets[0]?.id ?? ""));
  // Ubah catatan: kantong lama tetap dipakai walau sudah diarsipkan, supaya tidak berpindah diam-diam.
  const passPreset = !preset.edit && !preset.source && preset.kind === "transfer" && preset.category === PASS;
  const [fromP, setFromP] = useState((preset.edit || preset.source) && preset.kind === "transfer" ? (preset.pocket_id ?? "") : passPreset ? (preset.pocket_id ?? first("personal")) : "");
  // Biaya usaha dibayar pakai uang pribadi (talangan).
  const [payPersonal, setPayPersonal] = useState(preset.pay_personal && (preset.edit || pockets.some((p) => p.id === preset.pay_personal && !p.book_id && p.own !== false)) ? preset.pay_personal : "");
  const [toP, setToP] = useState(preset.edit || preset.source ? (preset.to_pocket_id ?? "") : passPreset ? first("business") : "");
  // Uang pribadi ke kantong buku: modal (tidak ditagih) atau pinjaman (usaha berutang ke saya, SQL 114). Kosong = belum dipilih.
  const [loanPick, setLoanPick] = useState<"" | "loan" | "capital">(preset.edit && preset.kind === "transfer" ? (preset.category === "pinjam_usaha" ? "loan" : "capital") : preset.loan === undefined ? "" : preset.loan ? "loan" : "capital");
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (window.matchMedia("(min-width: 640px)").matches) amountRef.current?.focus();
  }, []);
  // Simpan isian setiap berubah (hanya catatan baru). Kosong = tidak ada yang perlu dipulihkan.
  useEffect(() => {
    if (!draftable || state?.message) return;
    try {
      if (!amount && !noteText.trim() && !detailText.trim()) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), kind, group, category, amount, day, custom, note: noteText, detail: detailText, pocket, pay: payPersonal } satisfies SheetDraft));
    } catch {}
  }, [draftable, state, kind, group, category, amount, day, custom, noteText, detailText, pocket, payPersonal]);
  const close = () => {
    if (draftable) clearDraft();
    onClose();
  };
  const cheered = useRef<FormState | null>(null);
  useEffect(() => {
    if (state?.message) {
      if (draftable) clearDraft();
      const income = !preset.edit && kind === "in" && wallet === "personal" && !g.book && isFlow(category) && !isPass(category) ? { amount: Number(amount.replace(/[^\d]/g, "")) || 0, pocket } : undefined;
      // Uang masuk pribadi: kalimat semangatnya menunggu, supaya tidak menutupi tawaran menyisihkan (lihat done).
      // Kalimat semangat acak setelah transaksi terakhir tersimpan (Ridha, 14 Des 2026).
      // Sekali per simpan: onDone berganti saat halaman memuat ulang, jadi efek ini bisa jalan lagi.
      if (!preset.edit && left === 0 && cheered.current !== state) {
        cheered.current = state;
        if (!income) cheerToast("uang");
      }
      const t = setTimeout(() => onDone(income), 700);
      return () => clearTimeout(t);
    }
    // Hanya saat hasil simpan berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, onDone]);

  const scope = g.book ? g.key : null;
  const cats = kind === "transfer" ? [] : catList(wallet, kind, g.book, scopeCats(userCats, scope));
  // Kategori sendiri: Pribadi selalu boleh, buku bersama hanya pemilik/pengelola.
  const canCat = !g.book || managed.has(g.key);
  const ownPockets = pockets.filter((p) => p.own !== false && !p.tracked_only);
  const date = day === "custom" ? custom : jakarta(Number(day));
  const personalPockets = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal");
  // Keluar: dibayar pakai uang pribadi (talangan). Masuk: diterima di kantong pribadi (uang usaha di tangan pribadi, SQL 071).
  const canAdvance = (!preset.edit || !!preset.mine) && !preset.locked && category !== PASS && (kind === "out" || kind === "in") && !!g.key && managed.has(g.key) && personalPockets.length > 0;
  const editMove = !!preset.edit && kind === "transfer";
  // Hanya untuk "Tambah modal / pinjaman usaha"; "Pindah antar kantong" murni pindah dana, tidak ditanya (23 Des 2026).
  const bookTo = kind === "transfer" && !!fromP && !!toP && personalPockets.some((p) => p.id === fromP) ? books.find((b) => managed.has(b.id) && b.id === pockets.find((p) => p.id === toP)?.book_id) : undefined;
  const loanTo = category === "tambah_modal" || category === "pinjam_usaha" ? bookTo : undefined;
  // Usaha yang hanya dikelola: uang pribadi yang masuk hampir selalu ditagih kembali.
  const loan = !!loanTo && (loanPick ? loanPick === "loan" : isEntrusted(loanTo));
  const tone = kind === "in" ? "text-success" : kind === "out" ? "text-brand" : "text-heading";

  if (state?.message)
    return (
      <div className="py-10 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success/10 text-3xl">✓</div>
        <p className="mt-4 text-lg font-bold text-heading">Tersimpan</p>
        <p className="text-sm text-muted">{preset.edit ? "Perubahan sudah disimpan." : left > 0 ? `Lanjut ke transaksi berikutnya (${left} lagi)…` : "Catatan Anda sudah masuk."}</p>
      </div>
    );

  return (
    <form action={action}>
      {upsell && <Upsell onClose={() => setUpsell(false)} teaser={teaser} chat={upsell === "chat"} />}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-heading">{preset.edit ? "Ubah transaksi" : "Catat transaksi"}</h2>
        <button type="button" onClick={close} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup dan hapus isian" title="Tutup (isian dihapus)">
          <X className="h-5 w-5" />
        </button>
      </div>
      {top}
      {restoredNote && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-gold-soft/50 px-3 py-2 text-xs text-heading">
          <span className="flex-1">📝 Isian Anda tadi masih tersimpan. Tinggal lanjutkan.</span>
          <button
            type="button"
            onClick={() => {
              clearDraft();
              setRestoredNote(false);
              setAmount("");
              setNoteText("");
              setDetailText("");
              setDetailOpen(false);
              setCategory("");
              setDay("0");
            }}
            className="shrink-0 font-semibold text-brand"
          >
            Kosongkan
          </button>
        </div>
      )}

      {preset.source ? (
        <div className="mb-4 space-y-2 rounded-3xl bg-gold-soft/40 p-3 ring-1 ring-gold/40">
          {preset.said && <UserBubble>{preset.said}</UserBubble>}
          <AssistantBubble>
            Siap, sudah aku catat{preset.step ? ` (transaksi ${preset.step})` : ""} dari {preset.source === "scan" ? "foto nota" : "ceritamu"} ✍️ Cek sebentar di bawah, ubah bila perlu, lalu tekan <b>Simpan</b>.
          </AssistantBubble>
        </div>
      ) : (
        !preset.kind && !preset.category && !preset.edit && !restored && <SmartBar onDrafts={onDrafts} plus={plus} onLocked={() => setUpsell("chat")} />
      )}
      <input type="hidden" name="kind" value={kind} />
      {preset.edit && <input type="hidden" name="id" value={preset.edit} />}
      {preset.source && <input type="hidden" name="source" value={preset.source} />}
      <input type="hidden" name="wallet" value={wallet} />
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="tx_date" value={date} />
      <input type="hidden" name="dream_mode" value={dreamMode} />
      <input type="hidden" name="dream_pick" value={dreamPick} />
      {kind === "transfer" && category === "tabung" && <input type="hidden" name="dream_id" value={dreamId} />}
      {kind === "transfer" ? (
        <>
          <input type="hidden" name="pocket_id" value={category === "tabung" && !plus ? toP : fromP} />
          <input type="hidden" name="to_pocket_id" value={toP} />
          {loan && <input type="hidden" name="as_loan" value="1" />}
        </>
      ) : (
        <>
          <input type="hidden" name="pocket_id" value={pocket} />
          {canAdvance && payPersonal && <input type="hidden" name="pay_personal" value={payPersonal} />}
        </>
      )}

      {editMove && (
        <p className="rounded-2xl bg-paper px-3.5 py-2.5 text-sm font-semibold text-heading">
          {catInfo({ wallet, kind: "transfer", category }).emoji} {loanTo ? "Uang pribadi ke kas usaha" : catInfo({ wallet, kind: "transfer", category }).label}
        </p>
      )}
      {preset.locked && (
        <p className="rounded-2xl bg-gold-soft/40 px-3.5 py-2.5 text-xs text-muted">
          Nominal catatan ini terhubung ke {linkedHref(category).includes("tagihan") ? "Tagihan & Piutang" : "Kekayaan bersih"}. Di sini Anda bisa mengubah kantong, tanggal, dan keterangannya.{" "}
          <Link href={linkedHref(category, g.key || null)} className="font-semibold text-brand">Buka halamannya →</Link>
        </p>
      )}
      {!editMove && !preset.locked && <div className={`grid ${preset.edit ? "grid-cols-2" : "grid-cols-3"} gap-1 rounded-2xl bg-paper p-1`}>
        {KINDS.filter((x) => !preset.edit || x.k !== "transfer").map((x) => (
          <button
            key={x.k}
            type="button"
            onClick={() => {
              setKind(x.k);
              setCategory(x.k === "transfer" ? "gaji_diri" : "");
            }}
            className={`rounded-xl py-2 text-sm font-semibold transition ${kind === x.k ? "bg-white text-heading shadow-soft" : "text-muted"}`}
          >
            {x.label}
          </button>
        ))}
      </div>}

      {kind !== "transfer" && !preset.locked && (
        <div className="mt-4 -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 text-sm">
          <span className="shrink-0 text-muted">Buku:</span>
          {groups.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => {
                if (x.wallet !== wallet || x.book !== g.book) setCategory("");
                setGroup(x.key);
                setPocket(x.pockets[0]?.id ?? "");
              }}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 font-semibold whitespace-nowrap transition ${group === x.key ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"}`}
            >
              {x.emoji} {x.label}
            </button>
          ))}
        </div>
      )}
      {kind !== "transfer" && g.entrusted && <p className="mt-1 text-[11px] text-muted">{g.book === "fund" ? "📒 Uang titipan" : "🤝 Usaha yang Anda kelola"}: dicatat rapi, tapi tidak dihitung sebagai uang atau kekayaan Anda.</p>}
      {kind !== "transfer" && !canAdvance && <WalletPockets teaserKeys={teaser} list={g.pockets} value={pocket} onChange={setPocket} plus={plus || (!!g.key && books.some((b) => b.id === g.key && b.owner_plus))} onLocked={() => setUpsell(true)} />}
      {canAdvance && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-medium text-muted">{kind === "in" ? "Diterima di:" : "Dibayar pakai:"}</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {g.pockets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setPocket(p.id); setPayPersonal(""); }}
                className={`flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition ${!payPersonal && pocket === p.id ? "border-brand bg-brand/5 text-heading" : "border-line text-ink hover:bg-paper"}`}
              >
                <PocketBadge type={p.type} provider={p.provider} size={26} /> {pocketName(p)}
              </button>
            ))}
            {personalPockets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPayPersonal(p.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full border border-dashed py-1 pr-3 pl-1 text-sm font-semibold transition ${payPersonal === p.id ? "border-gold bg-gold-soft/50 text-heading" : "border-line text-ink hover:bg-paper"}`}
              >
                <PocketBadge type={p.type} provider={p.provider} size={26} /> {p.name} <span className="text-[11px] font-medium text-muted">· pribadi</span>
              </button>
            ))}
          </div>
          {payPersonal && kind === "in" && (
            <p className="mt-2 rounded-xl bg-gold-soft/40 px-3 py-2 text-xs text-muted">
              📲 Diterima di uang pribadi: pemasukan tetap masuk laporan {g.label}, saldo {personalPockets.find((p) => p.id === payPersonal)?.name} bertambah, dan dicatat sebagai <b className="text-heading">uang usaha di kantong pribadi</b> (belum disetor). Nanti tinggal tekan &quot;Setor ke usaha&quot;. Kekayaan bersih tidak dihitung dua kali.
            </p>
          )}
          {payPersonal && kind === "out" && (
            <p className="mt-2 rounded-xl bg-gold-soft/40 px-3 py-2 text-xs text-muted">
              🤝 Pakai uang pribadi: biaya tetap masuk laporan {g.label}, saldo {personalPockets.find((p) => p.id === payPersonal)?.name} berkurang, dan dicatat sebagai <b className="text-heading">talangan</b> ({g.label} berutang ke Anda). Anggota lain hanya melihat &quot;Diambil dari {personalPockets.find((p) => p.id === payPersonal)?.name} Anda&quot;, tanpa saldonya.
            </p>
          )}
        </div>
      )}

      <label className="mt-5 block">
        <span className="text-xs font-medium text-muted">Nominal</span>
        <div className={`mt-1 flex items-baseline gap-2 border-b-2 border-line pb-1 focus-within:border-brand ${tone}`}>
          <span className="text-xl font-semibold">Rp</span>
          <input
            ref={amountRef}
            name="amount"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={amount}
            readOnly={!!preset.locked}
            onChange={(e) => {
              const v = Number(e.target.value.replace(/[^\d]/g, "")) || 0;
              setAmount(v ? v.toLocaleString("id-ID") : "");
            }}
            className="w-full bg-transparent text-4xl font-bold tracking-tight outline-none placeholder:text-line"
          />
        </div>
      </label>

      <label className="mt-4 block">
        <span className="text-xs font-medium text-muted">{kind === "in" ? "Uang dari mana / untuk apa?" : kind === "out" ? "Uangnya untuk apa?" : "Keterangan"}</span>
        <input
          name="note"
          maxLength={200}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder={kind === "in" ? "misal: jual 20 kotak brownies" : kind === "out" ? "misal: beli tepung 5 kg" : "misal: setor modal bulan ini"}
          className="input mt-1"
          enterKeyHint="next"
        />
      </label>

      {kind === "transfer" ? (
        <div className="mt-5 space-y-2">
          {!editMove && dreams.length > 0 && ownPockets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCategory("tabung");
                setToP(first("personal"));
                setFromP(first("personal"));
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${category === "tabung" ? "border-brand bg-brand/5" : "border-gold/50 bg-gold-soft/30 hover:bg-gold-soft/60"}`}
            >
              <span className="text-2xl">🐷</span>
              <span className="flex-1">
                <span className="font-semibold text-heading">Tabung untuk mimpi</span>
                <span className="block text-xs text-muted">Sisihkan uang di kantong untuk mimpi pilihan. Tabungan mimpinya ikut bertambah.</span>
              </span>
            </button>
          )}
          {category === "tabung" && (
            <div className="space-y-3 rounded-2xl bg-paper p-3.5">
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted">Untuk mimpi:</p>
                <div className="flex flex-wrap gap-2">
                  {dreams.map((d) => (
                    <button key={d.id} type="button" onClick={() => setDreamId(d.id)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${dreamId === d.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
                      ✨ {d.title}
                    </button>
                  ))}
                </div>
              </div>
              <PocketPick label="Disimpan di kantong:" list={ownPockets} value={toP} onChange={setToP} always nameOf={nameOf} />
              {plus && <PocketPick label="Diambil dari kantong:" list={ownPockets} value={fromP} onChange={setFromP} always nameOf={nameOf} />}
              {(() => {
                const src = ownPockets.find((p) => p.id === (plus ? fromP : toP));
                return src ? <p className="text-xs text-muted">Saldo bebas {src.name}: {rp(freeBalance(src))}</p> : null;
              })()}
            </div>
          )}
          {!editMove && TRANSFERS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setCategory(t.key);
                setFromP(first(t.from));
                setToP(first(t.to));
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${category === t.key ? "border-brand bg-brand/5" : "border-line hover:bg-paper"}`}
            >
              <span className="text-2xl">{t.emoji}</span>
              <span className="flex-1">
                <span className="flex items-center gap-1.5 font-semibold text-heading">
                  {t.label}
                  <span className="flex items-center gap-1 text-xs font-medium text-muted">
                    ({WALLET_LABEL[t.from]} <ArrowRight className="h-3 w-3" /> {WALLET_LABEL[t.to]})
                  </span>
                </span>
                <span className="block text-xs text-muted">{t.hint}</span>
              </span>
            </button>
          ))}
          {!editMove && pockets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!plus) return setUpsell(true);
                setCategory(MOVE.key);
                setFromP(pockets[0]?.id ?? "");
                setToP(pockets[1]?.id ?? "");
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${plus ? "" : "opacity-70"} ${category === MOVE.key ? "border-brand bg-brand/5" : "border-line hover:bg-paper"}`}
            >
              <span className="text-2xl">{MOVE.emoji}</span>
              <span className="flex-1">
                <span className="flex items-center gap-1.5 font-semibold text-heading">
                  {MOVE.label} {!plus && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-brand">PLUS</span>}
                </span>
                <span className="block text-xs text-muted">{MOVE.hint}</span>
              </span>
            </button>
          )}
          {(() => {
            const tr = TRANSFERS.find((t) => t.key === category);
            const side = (w?: Wallet) => (w === "personal" ? movable.filter((p) => p.wallet === "personal" && (p.own !== false || !!p.book_id)) : movable.filter((p) => p.wallet === w));
            // Ubah catatan: pinjaman ke buku mana pun yang saya kelola; pengembalian & setoran tetap di buku yang sama.
            const bookOf = (id?: string | null) => pockets.find((p) => p.id === id)?.book_id ?? null;
            const sameBook = (id?: string | null) => pockets.filter((p) => !!p.book_id && p.book_id === bookOf(id));
            const from = category === MOVE.key ? pockets : category === "talangan_kembali" || category === "modal_kembali" ? sameBook(preset.pocket_id) : category === "pinjam_usaha" || category === "titipan_setor" ? personalPockets : side(tr?.from);
            const to = category === MOVE.key ? pockets.filter((p) => p.id !== fromP) : category === "pinjam_usaha" ? movable.filter((p) => !!p.book_id) : category === "titipan_setor" ? sameBook(preset.to_pocket_id) : category === "talangan_kembali" || category === "modal_kembali" ? personalPockets : side(tr?.to);
            const always = editMove || !!preset.source || category === MOVE.key;
            return (
              <>
                <PocketPick label="Dari kantong:" list={from} value={fromP} onChange={(id) => { setFromP(id); if (id === toP) setToP(pockets.find((p) => p.id !== id)?.id ?? ""); }} always={always} nameOf={nameOf} />
                <PocketPick label="Ke kantong:" list={to} value={toP} onChange={setToP} always={always} nameOf={nameOf} />
                {loanTo && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-xs font-medium text-muted">Uang ini modal atau pinjaman?</p>
                    <div className="grid grid-cols-2 gap-2">
                      {([["capital", "🌱 Modal", "Tidak ditagih, tercatat sebagai modal saya"], ["loan", "🤝 Pinjaman", "Harus dikembalikan usaha ke saya"]] as const).map(([k, t, d]) => (
                        <button key={k} type="button" aria-pressed={loan === (k === "loan")} onClick={() => setLoanPick(k)} className={`rounded-2xl border p-3 text-left transition ${loan === (k === "loan") ? "border-brand bg-brand/5" : "border-line hover:bg-paper"}`}>
                          <span className="block text-sm font-semibold text-heading">{t}</span>
                          <span className="block text-xs text-muted">{d}</span>
                        </button>
                      ))}
                    </div>
                    {loan && <p className="mt-2 rounded-xl bg-gold-soft/40 px-3 py-2 text-xs text-muted">{loanTo.name} berutang ke Anda sebesar ini. Belanja dari kas itu nanti dicatat pakai kantong {loanTo.name}, jadi tidak tertagih dua kali.</p>}
                  </div>
                )}
                {category === MOVE.key && bookTo && (
                  <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs text-muted">
                    Dicatat sebagai pindah dana saja. Kalau uang ini modal atau harus dikembalikan, {editMove ? <>ubah di halaman <b>Uang pribadi saya</b>.</> : <>pilih <b>Tambah modal / pinjaman usaha</b>.</>}
                  </p>
                )}
              </>
            );
          })()}
        </div>
      ) : preset.locked ? null : (
        <div className="mt-5">
          <p className="mb-2 text-xs font-medium text-muted">Kategori</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {cats.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c.key)}
                className={`flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 text-center transition ${category === c.key ? "border-brand bg-brand/5" : "border-transparent bg-paper hover:border-line"}`}
              >
                <span className="text-2xl leading-none">{c.emoji}</span>
                <span className="line-clamp-2 text-[11px] leading-tight font-medium text-ink">{c.label}</span>
              </button>
            ))}
            {canCat && (
              <CategoryQuickNew
                key={`${scope}-${kind}`}
                scope={{ book: scope, wallet, kind: kind as "in" | "out" }}
                plus={plus}
                manageHref={`/keuangan/kategori${scope ? `?b=${scope}` : wallet === "business" ? "?w=business" : ""}`}
                onAdded={(c) => {
                  onCat(c);
                  setCategory(c.key);
                }}
              />
            )}
          </div>
          {!preset.edit && kind === "out" && wallet === "personal" && !g.key && category === "cicilan" && <DebtPick onAmount={(n) => !amount && setAmount(n.toLocaleString("id-ID"))} />}
          {!preset.edit && !!g.key && managed.has(g.key) && (kind === "in" || kind === "out") && (
            <p className={`mt-2.5 rounded-xl px-3 py-2 text-xs ${["bayar_pinjaman", "pinjaman_masuk"].includes(category) ? "bg-gold-soft/60 text-heading" : "bg-paper text-muted"}`}>
              {category === "bayar_pinjaman" || category === "pinjaman_masuk" ? "Pinjaman lebih rapi dicatat di Tagihan & Piutang: ada sisa, cicilan, dan pengingatnya. " : kind === "out" ? "Barang sudah ada tapi belum dibayar, atau sedang melunasi utang? " : "Pelanggan belum bayar, atau sedang melunasi? "}
              <Link href={`/keuangan/tagihan?b=${g.key}${category === "bayar_pinjaman" ? "" : `&baru=${kind === "out" || category === "pinjaman_masuk" ? "owe" : "lend"}${category === "pinjaman_masuk" ? "&jenis=pinjaman" : ""}`}`} className="font-semibold text-brand">Buka Tagihan & Piutang →</Link>
            </p>
          )}
          {!preset.edit && kind === "out" && wallet === "personal" && !g.key && <InvestPick active={category === "aset_beli"} onPick={() => setCategory(category === "aset_beli" ? "" : "aset_beli")} />}
          {category === PASS && (
            <p className="mt-2.5 rounded-xl bg-gold-soft/60 px-3 py-2 text-xs text-heading">
              📨 Uang orang lain yang hanya lewat di kantong Anda, misal uang bos untuk gaji tim. {kind === "in" ? "Tidak dihitung sebagai penghasilan Anda." : <>Tidak dihitung sebagai belanja Anda. Diteruskan ke kas usaha di EClub? Pakai <b>Pindah dana › Teruskan uang lewat</b>.</>}
            </p>
          )}
          {category === "tabungan" && dreams.length > 0 && (
            <p className="mt-2 rounded-xl bg-gold-soft/50 px-3 py-2 text-xs text-heading">
              Tip: pakai <b>Pindah dana › Tabung untuk mimpi</b> supaya uangnya tetap di kantong Anda dan tercatat sebagai tabungan mimpi.
            </p>
          )}
          {(() => {
            const p = pockets.find((x) => x.id === pocket);
            const amt = Number(amount.replace(/[^\d]/g, "")) || 0;
            if (preset.edit || kind !== "out" || !p || !p.earmarks?.length || amt <= Math.max(0, freeBalance(p))) return null;
            const over = Math.min(amt - Math.max(0, freeBalance(p)), earmarked(p));
            const marks = p.earmarks;
            return (
              <div className="mt-4 rounded-2xl border border-gold bg-gold-soft/40 p-3.5">
                <p className="text-sm font-bold text-heading">🐷 Uang ini sudah Anda sisihkan untuk mimpi</p>
                <p className="mt-0.5 text-xs text-muted">
                  Di {p.name}: {marks.map((e) => `${e.title} ${rp(e.amount)}`).join(", ")}. Pengeluaran ini memakai {rp(over)} dari tabungan tersebut. Untuk apa?
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {marks.map((e) => (
                    <button key={e.dream_id} type="button" onClick={() => { setDreamMode("for"); setDreamPick(e.dream_id); }} className={`w-full rounded-xl border px-3 py-2 text-left text-sm font-semibold ${dreamMode === "for" && dreamPick === e.dream_id ? "border-brand bg-white text-heading" : "border-line bg-white/60 text-ink"}`}>
                      ✅ Memang untuk mimpi &quot;{e.title}&quot;
                    </button>
                  ))}
                  <button type="button" onClick={() => { setDreamMode("other"); setDreamPick(marks.length === 1 ? marks[0].dream_id : ""); }} className={`w-full rounded-xl border px-3 py-2 text-left text-sm font-semibold ${dreamMode === "other" ? "border-danger bg-white text-danger" : "border-line bg-white/60 text-ink"}`}>
                    ⚠️ Untuk keperluan lain
                  </button>
                </div>
                {dreamMode === "other" && (
                  <div className="mt-2.5">
                    <p className="text-xs font-medium text-heading">Mimpi mana yang dikorbankan? Tabungannya berkurang {rp(over)}, jadi sisa target menabungnya bertambah.</p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {marks.map((e) => (
                        <button key={e.dream_id} type="button" onClick={() => setDreamPick(e.dream_id)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${dreamPick === e.dream_id ? "border-danger bg-danger text-white" : "border-line bg-white"}`}>
                          {e.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        {(
          [
            ["0", "Hari ini"],
            ["-1", "Kemarin"],
            ["custom", "Pilih tanggal"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => setDay(v)}
            className={`rounded-full border px-3.5 py-1.5 font-medium transition ${day === v ? "border-heading bg-heading text-white" : "border-line text-ink hover:bg-paper"}`}
          >
            {l}
          </button>
        ))}
        {day === "custom" && <input type="date" value={custom} max={jakarta(0)} onChange={(e) => setCustom(e.target.value)} className="input w-auto py-1.5" />}
      </div>

      {detailOpen ? (
        <textarea name="detail" maxLength={1000} rows={3} value={detailText} onChange={(e) => setDetailText(e.target.value)} placeholder="Catatan / deskripsi (opsional), misal: beli di Toko Makmur, harga naik Rp2.000/kg" className="input mt-4" autoFocus={!preset.detail} />
      ) : (
        <button type="button" onClick={() => setDetailOpen(true)} className="mt-4 text-sm font-semibold text-brand/80 hover:text-brand">
          + Tambah catatan (deskripsi)
        </button>
      )}

      {(kind === "in" || kind === "out") &&
        (proofOpen ? (
          <div className="mt-4 rounded-2xl border border-line p-3">
            <p className="mb-2 text-sm font-semibold text-heading">📎 Bukti / foto nota <span className="font-normal text-muted">(opsional)</span></p>
            <DriveField name="proof_url" defaultValue={preset.proof_url} label="Keuangan - Nota" folder={[DRIVE_FOLDER.keuangan]} pendingFile={receiptFile} placeholder="Tempel link foto nota / bukti transfer" />
          </div>
        ) : (
          <button type="button" onClick={() => setProofOpen(true)} className="mt-3 block text-sm font-semibold text-brand/80 hover:text-brand">
            + Lampirkan bukti / foto nota
          </button>
        ))}

      {state?.error && <p className="mt-4 rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{state?.error}</p>}

      <SubmitButton className="btn-primary mt-5 w-full py-3.5 text-base">{preset.edit ? "Simpan perubahan" : "Simpan"}</SubmitButton>
    </form>
  );
}

const INVEST_KINDS: [string, string, string, string | null][] = [
  ["gold", "🥇", "Emas", "gram"],
  ["stock", "📈", "Saham", "lembar"],
  ["fund", "📊", "Reksa dana", "unit"],
  ["deposit", "🏦", "Deposito", null],
  ["bond", "📜", "Obligasi / SBN", null],
  ["crypto", "🪙", "Kripto", "koin"],
];

/** Pengeluaran > Beli investasi (pribadi): bukan pengeluaran, tapi pindah bentuk ke investasi. */
/** Catat › Cicilan & utang: pilih tagihan yang dibayar supaya sisa utang ikut berkurang (SQL 037). */
function DebtPick({ onAmount }: { onAmount: (n: number) => void }) {
  const [list, setList] = useState<{ id: string; name: string; value: number; installment: number | null }[] | null>(null);
  const [pick, setPick] = useState("");
  useEffect(() => {
    fetch("/api/keuangan/tagihan")
      .then((r) => r.json())
      .then((j) => setList(j.debts ?? []))
      .catch(() => setList([]));
  }, []);
  if (!list) return null;
  return (
    <div className="mt-3 rounded-2xl bg-paper p-3">
      <input type="hidden" name="debt_id" value={pick} />
      <p className="mb-1.5 text-xs font-medium text-muted">Bayar tagihan yang mana?</p>
      {list.length === 0 ? (
        <p className="text-xs text-muted">
          Belum ada tagihan tercatat. <a href="/keuangan/tagihan#tambah" className="font-semibold text-brand">Catat tagihan</a> supaya sisa utang berkurang otomatis dan diingatkan sebelum jatuh tempo.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setPick(pick === d.id ? "" : d.id);
                if (pick !== d.id) onAmount(Math.min(d.value, d.installment || d.value));
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${pick === d.id ? "border-brand bg-white text-heading" : "border-line bg-white/60 text-ink"}`}
            >
              🧾 {d.name} · sisa Rp{d.value.toLocaleString("id-ID")}
            </button>
          ))}
        </div>
      )}
      {pick && <p className="mt-1.5 text-[11px] text-muted">Sisa utang berkurang otomatis. Bayar pokok bukan pengeluaran, jadi kekayaan bersih Anda tetap.</p>}
    </div>
  );
}

function InvestPick({ active, onPick }: { active: boolean; onPick: () => void }) {
  const [k, setK] = useState("gold");
  const [ready, setReady] = useState<{ strong: boolean; reasons: string[] } | null>(null);
  useEffect(() => {
    if (!active || ready) return;
    fetch("/api/keuangan/kesiapan").then((r) => r.json()).then(setReady).catch(() => setReady({ strong: false, reasons: [] }));
  }, [active, ready]);
  const info = INVEST_KINDS.find((x) => x[0] === k)!;
  return (
    <div className="mt-3">
      <button type="button" onClick={onPick} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand/5" : "border-dashed border-line hover:bg-paper"}`}>
        <span className="text-2xl">📥</span>
        <span className="flex-1">
          <span className="block text-sm font-semibold text-heading">Beli investasi</span>
          <span className="block text-xs text-muted">Emas, saham, reksa dana, deposito, SBN. Tidak dihitung sebagai pengeluaran.</span>
        </span>
      </button>
      {active && (
        <div className="mt-2 space-y-2.5 rounded-2xl bg-paper p-3">
          <input type="hidden" name="asset_kind" value={k} />
          <div className="flex flex-wrap gap-1.5">
            {INVEST_KINDS.map(([key, e, l]) => (
              <button key={key} type="button" onClick={() => setK(key)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${k === key ? "border-brand bg-white text-heading" : "border-line bg-white/60 text-ink"}`}>
                {e} {l}
              </button>
            ))}
          </div>
          <input name="asset_name" maxLength={60} className="input" placeholder={k === "stock" ? "Kode saham, misal BBRI" : k === "gold" ? "Misal: Emas Antam" : k === "fund" ? "Nama reksa dana" : k === "deposit" ? "Misal: Deposito BRI" : k === "bond" ? "Misal: ORI026" : "Misal: bitcoin"} />
          {info[3] && <input name="asset_qty" inputMode="decimal" className="input" placeholder={`Jumlah ${info[3]}${k === "stock" ? " (1 lot = 100 lembar)" : ""}`} />}
          <p className="text-[11px] text-muted">Kalau nama & jenisnya sama dengan investasi yang sudah ada, otomatis ditambahkan ke sana. Detail (bunga, jatuh tempo, harga terkini) ada di halaman Kekayaan Bersih.</p>
          <div className={`rounded-xl px-3 py-2 text-xs ${ready?.strong ? "border border-gold bg-gold-soft/60 text-heading" : "bg-white text-muted"}`}>
            🧭 <b>Di peta SEF, investasi dipelajari paling akhir</b> (tahap Spread Up). Pastikan penghasilan, arus kas, dan dana darurat aman lebih dulu.
            {ready?.strong && ready.reasons.length > 0 && <span className="mt-1 block">Catatan untuk Anda: {ready.reasons.join(", ")}.</span>}
            <Link href="/artikel/cara-mencatat-investasi-dan-kekayaan-bersih" className="mt-1 block font-semibold text-brand">Baca panduannya →</Link>
          </div>
        </div>
      )}
    </div>
  );
}

/** Tombol ✏️ di Riwayat: buka lembar Catat berisi transaksi ini untuk diubah. */
export function EditTx({ preset }: { preset: QuickPreset }) {
  return (
    <button type="button" onClick={() => openQuickAdd(preset)} className="rounded-lg px-2 py-1 text-xs text-muted hover:bg-paper hover:text-brand" aria-label="Ubah">
      ✏️
    </button>
  );
}

export function DeleteTx({ id, action, message = "Yakin hapus catatan ini?" }: { id: string; action: (fd: FormData) => Promise<void>; message?: string }) {
  return (
    <form action={action} data-confirm={message}>
      <input type="hidden" name="id" value={id} />
      <button className="rounded-lg px-2 py-1 text-xs text-muted hover:bg-paper hover:text-danger" aria-label="Hapus">
        ✕
      </button>
    </form>
  );
}
