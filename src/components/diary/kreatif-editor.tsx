"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Camera, Check, Copy, Eraser, Hand, Highlighter, Loader2, Maximize2, Minus, Move, PaintbrushVertical, Palette, Pen, PenLine, Plus, Redo2, RotateCw, Sparkles, Trash2, Type, Undo2, X, ZoomIn } from "lucide-react";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { MOODS, PAPERS, fromLocalInput, paperOf, toLocalInput, type DiaryEntry } from "@/lib/diary";
import { AI_WORD, CUTS, FREE_COLORS, MAX_PHOTOS, PAGE_H, PAGE_W, PLUS_COLORS, stickerPacks, TAPES, TOOLS, plusOnlyIn, uid, type El, type Item, type JournalPage, type Stroke, type ToolKey } from "@/lib/jurnal";
import { saveKreatif } from "@/app/actions/diary";
import { drawItem, drawStroke, hitsStroke, measureText, pageThumb, photoToData, renderPage } from "./jurnal-render";
import { useJurnalFonts } from "./jurnal-font";
import { useBackLayer } from "@/lib/back-layer";

const PlusTag = () => <span className="rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-heading">PLUS</span>;
const ProTag = () => <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">PRO AI</span>;

const TOOL_ICON: Record<ToolKey, typeof Pen> = { pena: Pen, spidol: PenLine, stabilo: Highlighter, crayon: Palette, kuas: PaintbrushVertical, hapus: Eraser };

type Panel = null | "tambah" | "kertas" | "warna";
type Mode = ToolKey | "pilih" | "geser";
const Z_MAX = 6;
const MAX_BACKING = 4200; // lebar piksel kanvas maksimum saat diperbesar (hemat memori HP)
type AddTab = "stiker" | "tulisan" | "selotip" | "potongan" | "foto";

/** Kotak pembatas tempelan dalam koordinat halaman (untuk menu pilihan). */
function itemAt(els: El[], x: number, y: number): Item | null {
  for (let i = els.length - 1; i >= 0; i--) {
    const e = els[i];
    if (e.t !== "i") continue;
    const c = Math.cos(-e.r), s = Math.sin(-e.r);
    const dx = x - e.x, dy = y - e.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    if (Math.abs(lx) <= e.w / 2 + 6 && Math.abs(ly) <= e.h / 2 + 6) return e;
  }
  return null;
}

let measureCtx: CanvasRenderingContext2D | null = null;
const mctx = () => (measureCtx ??= document.createElement("canvas").getContext("2d")!);

function wordSize(text: string, h = 84) {
  const m = measureText(mctx(), { s: text, f: "tangan" }, h * 0.5);
  return { w: Math.min(900, m.w + h * 0.9), h };
}

export function KreatifEditor({ islam, entry, initial, defPaper, full, pro, ai, onClose, onSaved }: { islam: boolean; entry?: DiaryEntry; initial?: JournalPage | null; defPaper: string; full: boolean; pro: boolean; ai: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const packs = stickerPacks(islam);
  const router = useRouter();
  const fontTick = useJurnalFonts();
  const startPaper = entry?.paper ?? defPaper;
  const [paper, setPaper] = useState(full || paperOf(startPaper).free ? startPaper : "garis");
  const [els, setEls] = useState<El[]>(initial?.els ?? []);
  const [past, setPast] = useState<El[][]>([]);
  const [future, setFuture] = useState<El[][]>([]);
  // Awal = Geser: halaman bisa digulir; baru menulis setelah memilih pena (Ridha).
  const [tool, setTool] = useState<Mode>("geser");
  const [fs, setFs] = useState(false);
  const [fsTools, setFsTools] = useState(false);
  const [z, setZ] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [gest, setGest] = useState<{ s: number; x: number; y: number } | null>(null);
  const [vp, setVp] = useState({ w: 360, h: 640 });
  const [color, setColor] = useState(paper === "malam" ? "#ffffff" : "#1f1a17");
  const [widthIdx, setWidthIdx] = useState(1);
  const [customW, setCustomW] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [tab, setTab] = useState<AddTab>("stiker");
  const [sel, setSel] = useState<string | null>(null);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [mood, setMood] = useState<string | null>(entry?.mood ?? null);
  const [when, setWhen] = useState(toLocalInput(entry?.entry_at ?? new Date().toISOString()));
  const [showMeta, setShowMeta] = useState(false);
  const [text, setText] = useState("");
  const [font, setFont] = useState<"tangan" | "biasa">("tangan");
  const [editText, setEditText] = useState<string | null>(null);
  const [aiWords, setAiWords] = useState<string[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [busy, start] = useTransition();
  const [cssW, setCssW] = useState(320);
  const wrapRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = useRef(false);
  const elsRef = useRef(els);
  elsRef.current = els;

  const dpr = typeof window === "undefined" ? 1 : Math.min(2.5, window.devicePixelRatio || 1);
  // Layar penuh: kertas muat di layar (z = 1), bisa diperbesar sampai Z_MAX.
  const fitW = Math.floor(Math.min(vp.w - 16, (vp.h - 24) * (PAGE_W / PAGE_H)));
  const dispW = fs ? fitW * z : cssW;
  const dispH = Math.round(dispW * (PAGE_H / PAGE_W));
  const scale = dispW / PAGE_W; // px layar per satuan halaman
  const bs = Math.min(dispW * dpr, MAX_BACKING) / PAGE_W; // piksel kanvas per satuan halaman
  const toolDef = TOOLS.find((t) => t.key === tool);
  const width = toolDef ? (customW ?? toolDef.widths[widthIdx]) : 6;
  const selItem = els.find((e): e is Item => e.t === "i" && e.id === sel) ?? null;

  // Tampilan biasa: selebar layar (boleh digulir). Layar penuh: ukuran jendela.
  useLayoutEffect(() => {
    const fit = () => {
      setCssW(Math.floor(Math.min(wrapRef.current?.clientWidth ?? 320, 760)));
      setVp({ w: window.innerWidth, h: window.innerHeight });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const center = useCallback((zz: number) => {
    const w = fitW * zz, h = Math.round(w * (PAGE_H / PAGE_W));
    setPan({ x: Math.round((vp.w - w) / 2), y: Math.round((vp.h - h) / 2) });
  }, [fitW, vp]);

  // Masuk layar penuh: kunci gulir halaman di belakang, kertas di tengah.
  useEffect(() => {
    if (!fs) return;
    center(1);
    setZ(1);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && finish();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fs]);

  const redraw = useCallback(() => {
    const c = baseRef.current;
    if (c) renderPage(c, { v: 1, els }, paper, bs, () => redraw());
  }, [els, paper, bs]);
  useEffect(() => redraw(), [redraw, fontTick]);

  const commit = useCallback((next: El[], prev: El[]) => {
    setPast((p) => [...p.slice(-59), prev]);
    setFuture([]);
    setEls(next);
    dirty.current = true;
  }, []);

  const lockMsg = (what: string) => toast(`${what} khusus member Plus.`, "error");

  // ---------- Coretan & penghapus ----------
  const live = useRef<{ id: number; pts: number[]; last: number; t: number; erased?: Set<string>; before?: El[]; drag?: { id: string; dx: number; dy: number; before: El[] } } | null>(null);
  const raf = useRef(0);

  const toPage = (e: React.PointerEvent | PointerEvent) => {
    const r = liveRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * PAGE_W, y: ((e.clientY - r.top) / r.height) * PAGE_H };
  };

  const drawLive = () => {
    raf.current = 0;
    const c = liveRef.current, L = live.current;
    if (!c || !L || !toolDef || tool === "hapus") return;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(bs, 0, 0, bs, 0, 0);
    drawStroke(ctx, { t: "s", id: "live", tool: tool as Stroke["tool"], c: color, w: width, p: L.pts.slice() });
  };
  const clearLive = () => {
    const c = liveRef.current;
    c?.getContext("2d")!.clearRect(0, 0, c.width, c.height);
  };

  // ---------- Geser & cubit (layar penuh) ----------
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; mx: number; my: number; z0: number; px: number; py: number } | null>(null);
  const panDrag = useRef<{ id: number; sx: number; sy: number; px: number; py: number } | null>(null);
  const gestRef = useRef<{ s: number; x: number; y: number } | null>(null);
  const clampZ = (v: number) => Math.min(Z_MAX, Math.max(1, v));

  /** Perbesar/perkecil dengan titik (cx, cy) di layar tetap di tempat. */
  const zoomAt = (nz: number, cx: number, cy: number) => {
    const z2 = clampZ(nz), k = z2 / z;
    setPan((p) => ({ x: Math.round(cx - (cx - p.x) * k), y: Math.round(cy - (cy - p.y) * k) }));
    setZ(z2);
  };

  const abortLive = () => {
    const L = live.current;
    live.current = null;
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    clearLive();
    if (L?.erased?.size && L.before) commitHistory(L.before);
    if (L?.drag && elsRef.current !== L.drag.before) commitHistory(L.drag.before);
  };

  const commitHistory = (before: El[]) => {
    setPast((p) => [...p.slice(-59), before]);
    setFuture([]);
    dirty.current = true;
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!fs && tool === "geser") return; // biarkan halaman digulir
    if (fs) {
      ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      if (fsTools) setFsTools(false);
      if (ptrs.current.size === 2) {
        // Dua jari = cubit untuk zoom & geser. Coretan yang baru dimulai dibatalkan.
        abortLive();
        panDrag.current = null;
        const [a, b] = [...ptrs.current.values()];
        pinch.current = { d0: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, z0: z, px: pan.x, py: pan.y };
        return;
      }
      if (ptrs.current.size > 2) return;
      if (tool === "geser") {
        panDrag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
        return;
      }
    }
    if (live.current || panel) {
      if (panel) setPanel(null);
      return;
    }
    const p = toPage(e);
    if (tool === "pilih") {
      const it = itemAt(els, p.x, p.y);
      setSel(it?.id ?? null);
      if (it) {
        e.currentTarget.setPointerCapture(e.pointerId);
        live.current = { id: e.pointerId, pts: [], last: 0, t: 0, drag: { id: it.id, dx: p.x - it.x, dy: p.y - it.y, before: els } };
      }
      return;
    }
    if (!toolDef?.free && !full) return lockMsg(`Alat ${toolDef?.label}`);
    e.currentTarget.setPointerCapture(e.pointerId);
    setSel(null);
    if (tool === "hapus") {
      live.current = { id: e.pointerId, pts: [], last: 0, t: 0, erased: new Set(), before: els };
      erase(p.x, p.y);
      return;
    }
    const pr = e.pointerType === "pen" ? Math.round((e.pressure || 0.5) * 100) : 60;
    live.current = { id: e.pointerId, pts: [Math.round(p.x), Math.round(p.y), pr], last: performance.now(), t: 0 };
    raf.current ||= requestAnimationFrame(drawLive);
  };

  const erase = (x: number, y: number) => {
    const L = live.current;
    if (!L?.erased) return;
    const hit = els.filter((el): el is Stroke => el.t === "s" && !L.erased!.has(el.id) && hitsStroke(el, x, y, width / 2));
    if (!hit.length) return;
    hit.forEach((h) => L.erased!.add(h.id));
    setEls((cur) => cur.filter((el) => !L.erased!.has(el.id)));
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (fs && ptrs.current.has(e.pointerId)) {
      ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const P = pinch.current;
      if (P && ptrs.current.size >= 2) {
        const [a, b] = [...ptrs.current.values()];
        const z2 = clampZ((P.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / P.d0);
        const k = z2 / P.z0, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        // Saat jari bergerak: hanya geser & skala CSS (ringan). Gambar ulang tajam setelah jari diangkat.
        const g = { s: k, x: Math.round(mx - (P.mx - P.px) * k), y: Math.round(my - (P.my - P.py) * k) };
        gestRef.current = g;
        setGest(g);
        return;
      }
      const D = panDrag.current;
      if (D && D.id === e.pointerId) {
        setPan({ x: D.px + e.clientX - D.sx, y: D.py + e.clientY - D.sy });
        return;
      }
    }
    const L = live.current;
    if (!L || L.id !== e.pointerId) return;
    const events = (e.nativeEvent.getCoalescedEvents?.() ?? []).length ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
    if (L.drag) {
      const p = toPage(e);
      const d = L.drag;
      setEls((cur) => cur.map((el) => (el.t === "i" && el.id === d.id ? { ...el, x: Math.round(p.x - d.dx), y: Math.round(p.y - d.dy) } : el)));
      return;
    }
    if (L.erased) {
      for (const ev of events) {
        const p = toPage(ev);
        erase(p.x, p.y);
      }
      return;
    }
    for (const ev of events) {
      const p = toPage(ev);
      const n = L.pts.length;
      const dx = p.x - L.pts[n - 3], dy = p.y - L.pts[n - 2];
      const dist = Math.hypot(dx, dy);
      if (dist < 1.5) continue;
      const now = ev.timeStamp || performance.now();
      const speed = dist / Math.max(1, now - L.last);
      L.last = now;
      const pr = ev.pointerType === "pen" ? Math.round((ev.pressure || 0.5) * 100) : Math.round(Math.max(15, Math.min(100, 100 - speed * 28)));
      L.pts.push(Math.round(p.x), Math.round(p.y), pr);
      if (L.pts.length > 11000) break;
    }
    raf.current ||= requestAnimationFrame(drawLive);
  };

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (fs) {
      ptrs.current.delete(e.pointerId);
      if (pinch.current) {
        if (ptrs.current.size < 2) {
          const P = pinch.current;
          pinch.current = null;
          const g = gestRef.current;
          if (g) {
            setZ(clampZ(P.z0 * g.s));
            setPan({ x: g.x, y: g.y });
          }
          gestRef.current = null;
          setGest(null);
        }
        return;
      }
      if (panDrag.current?.id === e.pointerId) {
        panDrag.current = null;
        return;
      }
    }
    const L = live.current;
    if (!L || L.id !== e.pointerId) return;
    live.current = null;
    if (L.drag) {
      if (elsRef.current !== L.drag.before) commitHistory(L.drag.before);
      return;
    }
    if (L.erased) {
      if (L.erased.size && L.before) commitHistory(L.before);
      return;
    }
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    clearLive();
    if (L.pts.length < 3) return;
    const s: Stroke = { t: "s", id: uid(), tool: tool as Stroke["tool"], c: color, w: width, p: L.pts };
    commit([...els, s], els);
  };

  // ---------- Tempelan ----------
  const addItem = (it: Omit<Item, "t" | "id" | "x" | "y" | "r"> & Partial<Pick<Item, "x" | "y" | "r">>) => {
    const n: Item = { t: "i", id: uid(), x: PAGE_W / 2 + (Math.random() - 0.5) * 120, y: PAGE_H / 2 + (Math.random() - 0.5) * 160, r: (Math.random() - 0.5) * 0.16, ...it };
    commit([...els, n], els);
    setSel(n.id);
    setTool("pilih");
    setPanel(null);
  };

  const patchSel = (fn: (it: Item) => Item | null) => {
    if (!selItem) return;
    const next = els.flatMap((e) => (e.t === "i" && e.id === selItem.id ? (fn(e) ?? []) : [e]));
    commit(next, els);
  };

  const order = (dir: 1 | -1) => {
    if (!selItem) return;
    const i = els.findIndex((e) => e.t === "i" && e.id === selItem.id);
    const j = dir === 1 ? els.length - 1 : 0;
    if (i === j) return;
    const next = els.filter((_, k) => k !== i);
    next.splice(dir === 1 ? next.length : 0, 0, els[i]);
    commit(next, els);
  };

  // Putar & ubah ukuran dari pegangan pojok.
  const rot = useRef<{ id: number; a0: number; d0: number; it: Item; before: El[] } | null>(null);
  const onRotDown = (e: React.PointerEvent) => {
    if (!selItem) return;
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = toPage(e);
    rot.current = { id: e.pointerId, a0: Math.atan2(p.y - selItem.y, p.x - selItem.x), d0: Math.max(10, Math.hypot(p.x - selItem.x, p.y - selItem.y)), it: selItem, before: els };
  };
  const onRotMove = (e: React.PointerEvent) => {
    const R = rot.current;
    if (!R || R.id !== e.pointerId) return;
    const p = toPage(e);
    const k = Math.max(0.15, Math.min(6, Math.hypot(p.x - R.it.x, p.y - R.it.y) / R.d0));
    const w = Math.max(20, Math.min(1800, R.it.w * k)), h = Math.max(14, Math.min(1800, R.it.h * k));
    const r = R.it.r + Math.atan2(p.y - R.it.y, p.x - R.it.x) - R.a0;
    setEls((cur) => cur.map((el) => (el.t === "i" && el.id === R.it.id ? { ...el, w: Math.round(w), h: Math.round(h), r: Math.round(r * 1000) / 1000 } : el)));
  };
  const onRotUp = () => {
    const R = rot.current;
    if (!R) return;
    rot.current = null;
    setPast((p) => [...p.slice(-59), R.before]);
    setFuture([]);
    dirty.current = true;
  };

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [els, ...f].slice(0, 60));
    setEls(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    setSel(null);
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, els]);
    setEls(future[0]);
    setFuture((f) => f.slice(1));
  };

  const addText = () => {
    const s = text.replace(/\r/g, "").trim();
    if (!s) return toast("Tulis dulu kalimatnya.", "error");
    if (!full && !FREE_COLORS.includes(color)) return lockMsg("Warna tambahan");
    const size = 54;
    if (editText && selItem?.k === "text") {
      const lines = selItem.s.split("\n").length;
      const fs = selItem.h / (lines * 1.18 + 0.25);
      const m = measureText(mctx(), { s, f: font }, fs);
      patchSel((it) => ({ ...it, s, f: font, w: Math.round(m.w), h: Math.round(m.h) }));
      setEditText(null);
      setText("");
      setPanel(null);
      return;
    }
    const m = measureText(mctx(), { s, f: font }, size);
    addItem({ k: "text", s, f: font, c: color, w: Math.round(m.w), h: Math.round(m.h), r: 0 });
    setText("");
  };

  const addSticker = (s: string, packFree: boolean) => {
    if (!packFree && !full) return lockMsg("Stiker ini");
    const word = s.startsWith(AI_WORD) || /\p{L}{2}/u.test(s);
    addItem({ k: "sticker", s, ...(word ? wordSize(s.startsWith(AI_WORD) ? s.slice(AI_WORD.length) : s) : { w: 150, h: 150 }) });
  };

  const tapeColor = () => (color === "#ffffff" || color === "#1f1a17" ? "#f3cdd8" : color);

  const onPhoto = async (f: File | undefined) => {
    if (!f) return;
    if (els.filter((e) => e.t === "i" && e.k === "photo").length >= MAX_PHOTOS) return toast(`Maksimal ${MAX_PHOTOS} foto per halaman.`, "error");
    try {
      const d = await photoToData(f);
      const im = new Image();
      im.src = d;
      await im.decode().catch(() => null);
      const ar = im.naturalWidth && im.naturalHeight ? im.naturalHeight / im.naturalWidth : 1.2;
      const w = 380;
      addItem({ k: "photo", s: d, w, h: Math.round(w * Math.min(1.6, Math.max(0.6, ar)) + 30) });
    } catch {
      toast("Foto tidak terbaca. Coba foto lain.", "error");
    }
  };

  const askAiWords = async () => {
    setAiBusy(true);
    const r = await fetch("/api/diary/kreatif-ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "kata", mood: MOODS.find((m) => m.key === mood)?.label ?? "", title }) })
      .then((x) => x.json())
      .catch(() => ({ error: "Koneksi terputus." }));
    setAiBusy(false);
    if (r.error) return toast(r.error, "error");
    setAiWords((r.words as string[]) ?? []);
  };

  const save = () =>
    start(async () => {
      const page: JournalPage = { v: 1, els };
      if (!els.length) return void toast("Halaman masih kosong. Coret, tulis, atau tempel sesuatu dulu.", "error");
      if (!full) {
        const p = plusOnlyIn(page);
        if (p) return void toast(`${p} khusus member Plus. Hapus dulu atau buka Plus.`, "error");
      }
      const thumb = await pageThumb(page, paper).catch(() => null);
      const r = await saveKreatif({ id: entry?.id ?? null, title, mood, paper, entry_at: fromLocalInput(when), page, thumb, body: entry?.kind === "kreatif" && entry.body && !entry.body.startsWith("🎨") ? entry.body : null });
      if (!r.ok) return void toast(r.error ?? "Gagal menyimpan.", "error");
      dirty.current = false;
      toast(r.points ? `Tersimpan · +${r.points} poin Teman Tumbuh 🌱` : "Tersimpan.");
      router.refresh();
      if (r.id) onSaved(r.id);
    });

  /** Alat gambar dipilih dari tampilan biasa = langsung layar penuh. */
  const pickTool = (k: ToolKey) => {
    setTool(k);
    setSel(null);
    if (!fs) setFs(true);
  };

  /** Tombol centang: selesai menggambar, kembali ke tampilan biasa (lalu Simpan). */
  const finish = () => {
    abortLive();
    ptrs.current.clear();
    pinch.current = null;
    panDrag.current = null;
    setGest(null);
    setFsTools(false);
    setPanel(null);
    setTool("geser");
    setZ(1);
    setFs(false);
  };

  const cancel = async () => {
    if (!dirty.current || (await askConfirm("Tutup tanpa menyimpan? Coretan yang belum disimpan akan hilang.", "Tutup"))) onClose();
  };
  // Kembali: keluar dari layar penuh dulu, baru menutup editor (ditanya bila ada coretan yang belum disimpan).
  useBackLayer(true, cancel);
  useBackLayer(fs, finish);

  // Tombol keyboard laptop: Ctrl+Z / Ctrl+Y, Delete.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") (e.preventDefault(), e.shiftKey ? redo() : undo());
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") (e.preventDefault(), redo());
      else if ((e.key === "Delete" || e.key === "Backspace") && sel) patchSel(() => null), setSel(null);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const colors = useMemo(() => (full ? [...FREE_COLORS, ...PLUS_COLORS] : FREE_COLORS), [full]);

  const pageEl = (
        <div className={`relative overflow-hidden border border-line shadow-soft ${fs ? "rounded-sm" : "rounded-xl"}`} style={{ width: dispW, height: dispH }}>
          <canvas ref={baseRef} className="absolute inset-0" style={{ width: dispW, height: dispH }} />
          <canvas
            ref={liveRef}
            width={Math.round(bs * PAGE_W)}
            height={Math.round(bs * PAGE_H)}
            className="absolute inset-0"
            style={{ width: dispW, height: dispH, touchAction: fs || tool !== "geser" ? "none" : "pan-y pinch-zoom", cursor: tool === "geser" ? (fs ? "grab" : "default") : tool === "pilih" ? "move" : "crosshair" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
          {selItem && (
            <div
              className="pointer-events-none absolute border-2 border-dashed border-brand/70"
              style={{ left: selItem.x * scale, top: selItem.y * scale, width: selItem.w * scale + 8, height: selItem.h * scale + 8, transform: `translate(-50%,-50%) rotate(${selItem.r}rad)` }}
            >
              <button
                type="button"
                aria-label="Putar & ubah ukuran"
                className="pointer-events-auto absolute -bottom-4 -right-4 grid h-8 w-8 place-items-center rounded-full bg-brand text-white shadow-lift"
                style={{ touchAction: "none" }}
                onPointerDown={onRotDown}
                onPointerMove={onRotMove}
                onPointerUp={onRotUp}
                onPointerCancel={onRotUp}
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
  );

  const selBar = () =>
    selItem && (
    <>

          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => (patchSel(() => null), setSel(null))}>
            <Trash2 className="h-3.5 w-3.5" /> Hapus
          </button>
          <button
            type="button"
            className="btn-ghost px-3 py-1.5 text-xs"
            onClick={() => {
              if (selItem.k === "photo" && els.filter((e) => e.t === "i" && e.k === "photo").length >= MAX_PHOTOS) return toast(`Maksimal ${MAX_PHOTOS} foto per halaman.`, "error");
              addItem({ ...selItem, x: selItem.x + 30, y: selItem.y + 30 });
            }}
          >
            <Copy className="h-3.5 w-3.5" /> Gandakan
          </button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => order(1)}>
            <ArrowUp className="h-3.5 w-3.5" /> Paling depan
          </button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => order(-1)}>
            <ArrowDown className="h-3.5 w-3.5" /> Paling belakang
          </button>
          {selItem.k === "text" && (
            <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => (setText(selItem.s), setFont(selItem.f ?? "tangan"), setEditText(selItem.id), setTab("tulisan"), setPanel("tambah"))}>
              <Type className="h-3.5 w-3.5" /> Ubah tulisan
            </button>
          )}
          {selItem.k !== "photo" && selItem.c !== color && (
            <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => (!full && !FREE_COLORS.includes(color) ? lockMsg("Warna tambahan") : patchSel((it) => ({ ...it, c: color })))}>
              <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: color }} /> Pakai warna ini
            </button>
          )}
            </>
  );

  const toolsEl = (
    <>
        <div className="flex items-center gap-0.5">
          <ToolBtn on={tool === "geser"} onClick={() => setTool("geser")} label="Geser">
            <Hand className="h-5 w-5" />
          </ToolBtn>
          <ToolBtn on={tool === "pilih"} onClick={() => setTool("pilih")} label="Pindah">
            <Move className="h-5 w-5" />
          </ToolBtn>
          {TOOLS.map((t) => {
            const I = TOOL_ICON[t.key];
            const lock = !t.free && !full;
            return (
              <ToolBtn key={t.key} on={tool === t.key} lock={lock} onClick={() => (lock ? lockMsg(`Alat ${t.label}`) : pickTool(t.key))} label={t.label}>
                <I className="h-5 w-5" />
              </ToolBtn>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPanel(panel === "warna" ? null : "warna")} className="flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1.5 text-xs font-semibold">
            <span className="h-5 w-5 rounded-full border border-line" style={{ background: color }} /> Warna
          </button>
          <div className="flex shrink-0 items-center gap-1">
            {(toolDef ?? TOOLS[0]).widths.map((w, i) => (
              <button key={i} type="button" onClick={() => (setWidthIdx(i), setCustomW(null))} aria-label={`Tebal ${i + 1}`} className={`grid h-8 w-8 place-items-center rounded-full ${customW === null && widthIdx === i ? "bg-brand/10 ring-2 ring-brand" : "bg-paper"}`}>
                <span className="rounded-full" style={{ width: 4 + i * 5, height: 4 + i * 5, background: tool === "hapus" ? "#999" : color, border: color === "#ffffff" ? "1px solid #ccc" : undefined }} />
              </button>
            ))}
          </div>
          {full ? (
            <input type="range" min={1} max={80} value={width} onChange={(e) => setCustomW(Number(e.target.value))} className="min-w-0 flex-1 accent-brand" aria-label="Ketebalan bebas" />
          ) : (
            <button type="button" onClick={() => lockMsg("Ketebalan bebas")} className="flex-1 text-left text-[11px] text-muted">
              🔒 Tebal bebas <PlusTag />
            </button>
          )}
        </div>

        {panel === "warna" && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {colors.map((c) => (
              <button key={c} type="button" onClick={() => (setColor(c), setPanel(null))} aria-label={c} className={`h-8 w-8 rounded-full border ${color === c ? "ring-2 ring-brand ring-offset-2" : "border-line"}`} style={{ background: c }} />
            ))}
            {full ? (
              <label className="relative grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-dashed border-muted text-muted" title="Warna apa saja">
                <Plus className="h-4 w-4" />
                <input type="color" value={color} onChange={(e) => setColor(e.target.value.toLowerCase())} className="absolute inset-0 opacity-0" />
              </label>
            ) : (
              <button type="button" onClick={() => lockMsg("24 warna lain & warna bebas")} className="flex items-center gap-1 rounded-full bg-paper px-3 text-xs text-muted">
                🔒 +24 warna & warna bebas <PlusTag />
              </button>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <button type="button" onClick={() => setPanel(panel === "tambah" ? null : "tambah")} className={`btn-ghost flex-1 whitespace-nowrap px-2 py-2 text-sm ${panel === "tambah" ? "border-brand text-brand" : ""}`}>
            <Plus className="h-4 w-4" /> Tempel & tulis
          </button>
          <button type="button" onClick={() => setPanel(panel === "kertas" ? null : "kertas")} className={`btn-ghost px-3 py-2 text-sm ${panel === "kertas" ? "border-brand text-brand" : ""}`}>
            <span className="h-4 w-4 rounded border border-line" style={paperOf(paper).style} /> Kertas
          </button>
          <button type="button" onClick={undo} disabled={!past.length} aria-label="Urungkan" title="Urungkan" className="btn-ghost px-2.5 py-2 disabled:opacity-30">
            <Undo2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={redo} disabled={!future.length} aria-label="Ulangi" title="Ulangi" className="btn-ghost px-2.5 py-2 disabled:opacity-30">
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {panel === "kertas" && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {PAPERS.map((x) => {
              const lock = !x.free && !full;
              return (
                <button key={x.key} type="button" onClick={() => (lock ? lockMsg(`Kertas ${x.label}`) : ((dirty.current = true), setPaper(x.key), setPanel(null)))} className={`shrink-0 text-center ${lock ? "opacity-60" : ""}`}>
                  <span className={`block h-12 w-12 rounded-xl border-2 ${paper === x.key ? "border-brand" : "border-line"}`} style={x.style} />
                  <span className="mt-1 block text-[11px] text-muted">
                    {lock && "🔒 "}
                    {x.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {panel === "tambah" && (
          <div className="space-y-2">
            <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-paper p-1 text-xs font-semibold">
              {(
                [
                  ["stiker", "Stiker", true],
                  ["tulisan", "Tulisan", true],
                  ["selotip", "Selotip hias", false],
                  ["potongan", "Potongan kertas", false],
                  ["foto", "Foto", false],
                ] as [AddTab, string, boolean][]
              ).map(([k, l, free]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className={`shrink-0 rounded-lg px-3 py-1.5 ${tab === k ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
                  {!free && !full && "🔒 "}
                  {l}
                </button>
              ))}
            </div>

            {tab === "stiker" && (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {ai && (
                  <div className="rounded-xl bg-brand/5 p-2">
                    {pro ? (
                      <button type="button" disabled={aiBusy} onClick={askAiWords} className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                        {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Buatkan kata penyemangat dengan AI (1 kredit)
                      </button>
                    ) : (
                      <Link href="/beli/pro" className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                        <Sparkles className="h-3.5 w-3.5" /> Kata penyemangat dari AI <ProTag />
                      </Link>
                    )}
                    {aiWords.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {aiWords.map((w) => (
                          <button key={w} type="button" onClick={() => addSticker(AI_WORD + w, true)} className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
                            {w}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {packs.map((pk) => {
                  const lock = !pk.free && !full;
                  return (
                    <div key={pk.key}>
                      <p className="mb-1 text-[11px] font-semibold text-muted">
                        {lock && "🔒 "}
                        {pk.label} {lock && <PlusTag />}
                      </p>
                      <div className={`flex flex-wrap gap-1.5 ${lock ? "opacity-60" : ""}`}>
                        {pk.items.map((s) =>
                          pk.words ? (
                            <button key={s} type="button" onClick={() => addSticker(s, pk.free)} className="rounded-full bg-gold/20 px-2.5 py-1 text-xs font-semibold text-heading">
                              {s}
                            </button>
                          ) : (
                            <button key={s} type="button" onClick={() => addSticker(s, pk.free)} className="grid h-10 w-10 place-items-center rounded-xl bg-paper text-2xl">
                              {s}
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "tulisan" && (
              <div className="space-y-2">
                <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={3} placeholder="Tulis kalimat, kutipan, atau judul…" className="input text-sm" />
                <div className="flex items-center gap-2">
                  <div className="flex gap-1 rounded-xl bg-paper p-1 text-xs font-semibold">
                    {(["tangan", "biasa"] as const).map((f) => (
                      <button key={f} type="button" onClick={() => setFont(f)} className={`rounded-lg px-3 py-1 ${font === f ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
                        {f === "tangan" ? "Tulisan tangan" : "Huruf biasa"}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={addText} className="btn-primary ml-auto px-4 py-1.5 text-sm">
                    {editText ? "Simpan tulisan" : "Tempel"}
                  </button>
                  {editText && (
                    <button type="button" onClick={() => (setEditText(null), setText(""))} className="text-muted" aria-label="Batal ubah">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-muted">Warna tulisan mengikuti warna terpilih. Geser, putar, dan perbesar setelah ditempel.</p>
              </div>
            )}

            {tab === "selotip" && (
              <Swatches
                lock={!full}
                onLock={() => lockMsg("Selotip hias")}
                items={TAPES.map((t) => ({ key: t.key, label: t.label, draw: (c) => drawItem(c, { t: "i", id: "p" + t.key, k: "tape", s: t.key, c: tapeColor(), x: 50, y: 30, w: 92, h: 30, r: 0 }) }))}
                onPick={(k) => addItem({ k: "tape", s: k, c: tapeColor(), w: 320, h: 60 })}
                hint="Warna selotip mengikuti warna terpilih."
              />
            )}

            {tab === "potongan" && (
              <Swatches
                lock={!full}
                onLock={() => lockMsg("Potongan kertas")}
                items={CUTS.map((t) => ({ key: t.key, label: t.label, draw: (c) => drawItem(c, { t: "i", id: "p" + t.key, k: "paper", s: t.key, c: tapeColor(), x: 50, y: 30, w: 84, h: 50, r: 0 }) }))}
                onPick={(k) => addItem({ k: "paper", s: k, c: tapeColor(), w: 420, h: 300 })}
                hint="Polkadot, kotak & warna polos mengikuti warna terpilih."
              />
            )}

            {tab === "foto" && (
              <div className="space-y-2">
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => (onPhoto(e.target.files?.[0]), (e.target.value = ""))} />
                <button type="button" onClick={() => (full ? fileRef.current?.click() : lockMsg("Tempel foto"))} className="grid h-24 w-full place-items-center rounded-2xl border-2 border-dashed border-line text-sm font-semibold text-muted">
                  <span className="flex flex-col items-center">
                    <Camera className="mb-1 h-6 w-6" /> {full ? "Ambil / pilih foto" : <>🔒 Tempel foto <PlusTag /></>}
                  </span>
                </button>
                <p className="text-[11px] text-muted">Maksimal {MAX_PHOTOS} foto per halaman. Foto diperkecil otomatis supaya ringan.</p>
              </div>
            )}
          </div>
        )}
    </>
  );

  const CurIcon = tool === "geser" ? Hand : tool === "pilih" ? Move : TOOL_ICON[tool];

  if (fs)
    return (
      <div className="fixed inset-0 z-[80] touch-none select-none overflow-hidden bg-[#e7e1da]" onWheel={(e) => zoomAt(z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY)}>
        <div className="absolute" style={gest ? { left: gest.x, top: gest.y, transform: `scale(${gest.s})`, transformOrigin: "0 0" } : { left: pan.x, top: pan.y }}>
          {pageEl}
        </div>

        {/* Atas: zoom + pilihan tempelan */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3" style={{ paddingTop: "max(12px, env(safe-area-inset-top))" }}>
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 p-1 shadow-lift">
            <button type="button" onClick={undo} disabled={!past.length} aria-label="Urungkan" className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-30">
              <Undo2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={redo} disabled={!future.length} aria-label="Ulangi" className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-30">
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 p-1 shadow-lift">
            <button type="button" onClick={() => zoomAt(z / 1.5, vp.w / 2, vp.h / 2)} disabled={z <= 1} aria-label="Perkecil" className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-30">
              <Minus className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => (setZ(1), center(1))} className="min-w-12 px-1 text-xs font-bold text-heading" title="Kembali ke ukuran awal">
              {Math.round(z * 100)}%
            </button>
            <button type="button" onClick={() => zoomAt(z * 1.5, vp.w / 2, vp.h / 2)} disabled={z >= Z_MAX} aria-label="Perbesar" className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-30">
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        </div>
        {selItem && <div className="pointer-events-auto absolute inset-x-0 top-16 flex flex-wrap justify-center gap-1.5 px-3 [&_button]:bg-white [&_button]:shadow-soft">{selBar()}</div>}

        {/* Lembar alat (dibuka dari tombol pena) */}
        {fsTools && (
          <div className="absolute inset-x-0 bottom-0 max-h-[75vh] space-y-2 overflow-y-auto overscroll-contain rounded-t-3xl [touch-action:pan-y] bg-white p-3 pb-24 shadow-lift" style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
            {toolsEl}
          </div>
        )}

        {/* Kanan bawah: tombol pena mengambang + centang selesai */}
        <div className="absolute bottom-0 right-0 flex items-center gap-2 p-4" style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
          <button type="button" onClick={() => setFsTools((v) => !v)} aria-label="Pilih pena, warna & tempelan" className={`grid place-items-center rounded-full bg-white shadow-lift transition-all ${fsTools ? "h-14 w-14" : "h-12 w-12"}`} style={{ boxShadow: `0 0 0 3px ${color}, 0 6px 16px rgba(0,0,0,.18)` }}>
            {fsTools ? <X className="h-5 w-5 text-ink" /> : <CurIcon className="h-5 w-5 text-ink" />}
          </button>
          <button type="button" onClick={finish} aria-label="Selesai menggambar" className="grid h-12 w-12 place-items-center rounded-full bg-brand text-white shadow-lift">
            <Check className="h-6 w-6" />
          </button>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl space-y-3 select-none">
      <div className="flex items-center gap-2">
        <button type="button" onClick={cancel} className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
          <ArrowLeft className="h-4 w-4" /> Batal
        </button>
        <input value={title} onChange={(e) => ((dirty.current = true), setTitle(e.target.value))} maxLength={120} placeholder="Judul (boleh kosong)" className="input min-w-0 flex-1 py-1.5 text-sm" />
        <button type="button" onClick={() => setShowMeta((v) => !v)} className="btn-ghost px-2.5 py-1.5 text-sm" aria-label="Tanggal & suasana hati">
          {MOODS.find((m) => m.key === mood)?.emoji ?? "🙂"}
        </button>
        <button type="button" disabled={busy} onClick={save} className="btn-primary px-4 py-1.5 text-sm">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan"}
        </button>
      </div>

      {showMeta && (
        <div className="card space-y-2 p-3">
          <input type="datetime-local" className="input w-auto py-1.5 text-sm" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Hari, tanggal & jam" />
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {MOODS.map((m) => (
              <button key={m.key} type="button" onClick={() => setMood(mood === m.key ? null : m.key)} className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${mood === m.key ? "border-brand bg-brand/5 font-semibold text-brand" : "border-line bg-white text-ink"}`}>
                {m.emoji} {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div ref={wrapRef} className="relative flex justify-center">
        {pageEl}
        {tool === "geser" && (
          <button type="button" onClick={() => setFs(true)} className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-heading shadow-soft">
            <Maximize2 className="h-3.5 w-3.5" /> Layar penuh
          </button>
        )}
      </div>
      {tool === "geser" && <p className="text-center text-xs text-muted">Pilih pulpen atau alat lain di bawah untuk mulai menggambar di layar penuh. Cubit dengan 2 jari untuk memperbesar.</p>}

      {selItem && <div className="flex flex-wrap justify-center gap-1.5">{selBar()}</div>}

      {/* Alat */}
      <div className="card space-y-2 p-2.5">
        <div className="flex items-center gap-0.5">
          <ToolBtn on={tool === "geser"} onClick={() => setTool("geser")} label="Geser">
            <Hand className="h-5 w-5" />
          </ToolBtn>
          <ToolBtn on={tool === "pilih"} onClick={() => setTool("pilih")} label="Pindah">
            <Move className="h-5 w-5" />
          </ToolBtn>
          {TOOLS.map((t) => {
            const I = TOOL_ICON[t.key];
            const lock = !t.free && !full;
            return (
              <ToolBtn key={t.key} on={tool === t.key} lock={lock} onClick={() => (lock ? lockMsg(`Alat ${t.label}`) : pickTool(t.key))} label={t.label}>
                <I className="h-5 w-5" />
              </ToolBtn>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPanel(panel === "warna" ? null : "warna")} className="flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1.5 text-xs font-semibold">
            <span className="h-5 w-5 rounded-full border border-line" style={{ background: color }} /> Warna
          </button>
          <div className="flex shrink-0 items-center gap-1">
            {(toolDef ?? TOOLS[0]).widths.map((w, i) => (
              <button key={i} type="button" onClick={() => (setWidthIdx(i), setCustomW(null))} aria-label={`Tebal ${i + 1}`} className={`grid h-8 w-8 place-items-center rounded-full ${customW === null && widthIdx === i ? "bg-brand/10 ring-2 ring-brand" : "bg-paper"}`}>
                <span className="rounded-full" style={{ width: 4 + i * 5, height: 4 + i * 5, background: tool === "hapus" ? "#999" : color, border: color === "#ffffff" ? "1px solid #ccc" : undefined }} />
              </button>
            ))}
          </div>
          {full ? (
            <input type="range" min={1} max={80} value={width} onChange={(e) => setCustomW(Number(e.target.value))} className="min-w-0 flex-1 accent-brand" aria-label="Ketebalan bebas" />
          ) : (
            <button type="button" onClick={() => lockMsg("Ketebalan bebas")} className="flex-1 text-left text-[11px] text-muted">
              🔒 Tebal bebas <PlusTag />
            </button>
          )}
        </div>

        {panel === "warna" && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {colors.map((c) => (
              <button key={c} type="button" onClick={() => (setColor(c), setPanel(null))} aria-label={c} className={`h-8 w-8 rounded-full border ${color === c ? "ring-2 ring-brand ring-offset-2" : "border-line"}`} style={{ background: c }} />
            ))}
            {full ? (
              <label className="relative grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-dashed border-muted text-muted" title="Warna apa saja">
                <Plus className="h-4 w-4" />
                <input type="color" value={color} onChange={(e) => setColor(e.target.value.toLowerCase())} className="absolute inset-0 opacity-0" />
              </label>
            ) : (
              <button type="button" onClick={() => lockMsg("24 warna lain & warna bebas")} className="flex items-center gap-1 rounded-full bg-paper px-3 text-xs text-muted">
                🔒 +24 warna & warna bebas <PlusTag />
              </button>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <button type="button" onClick={() => setPanel(panel === "tambah" ? null : "tambah")} className={`btn-ghost flex-1 whitespace-nowrap px-2 py-2 text-sm ${panel === "tambah" ? "border-brand text-brand" : ""}`}>
            <Plus className="h-4 w-4" /> Tempel & tulis
          </button>
          <button type="button" onClick={() => setPanel(panel === "kertas" ? null : "kertas")} className={`btn-ghost px-3 py-2 text-sm ${panel === "kertas" ? "border-brand text-brand" : ""}`}>
            <span className="h-4 w-4 rounded border border-line" style={paperOf(paper).style} /> Kertas
          </button>
          <button type="button" onClick={undo} disabled={!past.length} aria-label="Urungkan" title="Urungkan" className="btn-ghost px-2.5 py-2 disabled:opacity-30">
            <Undo2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={redo} disabled={!future.length} aria-label="Ulangi" title="Ulangi" className="btn-ghost px-2.5 py-2 disabled:opacity-30">
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {panel === "kertas" && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {PAPERS.map((x) => {
              const lock = !x.free && !full;
              return (
                <button key={x.key} type="button" onClick={() => (lock ? lockMsg(`Kertas ${x.label}`) : ((dirty.current = true), setPaper(x.key), setPanel(null)))} className={`shrink-0 text-center ${lock ? "opacity-60" : ""}`}>
                  <span className={`block h-12 w-12 rounded-xl border-2 ${paper === x.key ? "border-brand" : "border-line"}`} style={x.style} />
                  <span className="mt-1 block text-[11px] text-muted">
                    {lock && "🔒 "}
                    {x.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {panel === "tambah" && (
          <div className="space-y-2">
            <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-paper p-1 text-xs font-semibold">
              {(
                [
                  ["stiker", "Stiker", true],
                  ["tulisan", "Tulisan", true],
                  ["selotip", "Selotip hias", false],
                  ["potongan", "Potongan kertas", false],
                  ["foto", "Foto", false],
                ] as [AddTab, string, boolean][]
              ).map(([k, l, free]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className={`shrink-0 rounded-lg px-3 py-1.5 ${tab === k ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
                  {!free && !full && "🔒 "}
                  {l}
                </button>
              ))}
            </div>

            {tab === "stiker" && (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {ai && (
                  <div className="rounded-xl bg-brand/5 p-2">
                    {pro ? (
                      <button type="button" disabled={aiBusy} onClick={askAiWords} className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                        {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Buatkan kata penyemangat dengan AI (1 kredit)
                      </button>
                    ) : (
                      <Link href="/beli/pro" className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                        <Sparkles className="h-3.5 w-3.5" /> Kata penyemangat dari AI <ProTag />
                      </Link>
                    )}
                    {aiWords.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {aiWords.map((w) => (
                          <button key={w} type="button" onClick={() => addSticker(AI_WORD + w, true)} className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
                            {w}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {packs.map((pk) => {
                  const lock = !pk.free && !full;
                  return (
                    <div key={pk.key}>
                      <p className="mb-1 text-[11px] font-semibold text-muted">
                        {lock && "🔒 "}
                        {pk.label} {lock && <PlusTag />}
                      </p>
                      <div className={`flex flex-wrap gap-1.5 ${lock ? "opacity-60" : ""}`}>
                        {pk.items.map((s) =>
                          pk.words ? (
                            <button key={s} type="button" onClick={() => addSticker(s, pk.free)} className="rounded-full bg-gold/20 px-2.5 py-1 text-xs font-semibold text-heading">
                              {s}
                            </button>
                          ) : (
                            <button key={s} type="button" onClick={() => addSticker(s, pk.free)} className="grid h-10 w-10 place-items-center rounded-xl bg-paper text-2xl">
                              {s}
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "tulisan" && (
              <div className="space-y-2">
                <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={3} placeholder="Tulis kalimat, kutipan, atau judul…" className="input text-sm" />
                <div className="flex items-center gap-2">
                  <div className="flex gap-1 rounded-xl bg-paper p-1 text-xs font-semibold">
                    {(["tangan", "biasa"] as const).map((f) => (
                      <button key={f} type="button" onClick={() => setFont(f)} className={`rounded-lg px-3 py-1 ${font === f ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
                        {f === "tangan" ? "Tulisan tangan" : "Huruf biasa"}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={addText} className="btn-primary ml-auto px-4 py-1.5 text-sm">
                    {editText ? "Simpan tulisan" : "Tempel"}
                  </button>
                  {editText && (
                    <button type="button" onClick={() => (setEditText(null), setText(""))} className="text-muted" aria-label="Batal ubah">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-muted">Warna tulisan mengikuti warna terpilih. Geser, putar, dan perbesar setelah ditempel.</p>
              </div>
            )}

            {tab === "selotip" && (
              <Swatches
                lock={!full}
                onLock={() => lockMsg("Selotip hias")}
                items={TAPES.map((t) => ({ key: t.key, label: t.label, draw: (c) => drawItem(c, { t: "i", id: "p" + t.key, k: "tape", s: t.key, c: tapeColor(), x: 50, y: 30, w: 92, h: 30, r: 0 }) }))}
                onPick={(k) => addItem({ k: "tape", s: k, c: tapeColor(), w: 320, h: 60 })}
                hint="Warna selotip mengikuti warna terpilih."
              />
            )}

            {tab === "potongan" && (
              <Swatches
                lock={!full}
                onLock={() => lockMsg("Potongan kertas")}
                items={CUTS.map((t) => ({ key: t.key, label: t.label, draw: (c) => drawItem(c, { t: "i", id: "p" + t.key, k: "paper", s: t.key, c: tapeColor(), x: 50, y: 30, w: 84, h: 50, r: 0 }) }))}
                onPick={(k) => addItem({ k: "paper", s: k, c: tapeColor(), w: 420, h: 300 })}
                hint="Polkadot, kotak & warna polos mengikuti warna terpilih."
              />
            )}

            {tab === "foto" && (
              <div className="space-y-2">
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => (onPhoto(e.target.files?.[0]), (e.target.value = ""))} />
                <button type="button" onClick={() => (full ? fileRef.current?.click() : lockMsg("Tempel foto"))} className="grid h-24 w-full place-items-center rounded-2xl border-2 border-dashed border-line text-sm font-semibold text-muted">
                  <span className="flex flex-col items-center">
                    <Camera className="mb-1 h-6 w-6" /> {full ? "Ambil / pilih foto" : <>🔒 Tempel foto <PlusTag /></>}
                  </span>
                </button>
                <p className="text-[11px] text-muted">Maksimal {MAX_PHOTOS} foto per halaman. Foto diperkecil otomatis supaya ringan.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {!full && (
        <Link href="/fitur-plus" className="block text-center text-xs font-semibold text-brand">
          Plus: stabilo, crayon, kuas, warna & tebal bebas, semua stiker, selotip, potongan kertas, foto, dan bagikan →
        </Link>
      )}
    </div>
  );
}

function ToolBtn({ on, lock, onClick, label, children }: { on?: boolean; lock?: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={label} className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold disabled:opacity-30 ${on ? "bg-brand text-white" : "text-ink hover:bg-paper"} ${lock ? "opacity-55" : ""}`}>
      {children}
      <span className="w-full truncate">{label === "Penghapus" ? "Hapus" : label}</span>
      {lock && <span className="absolute right-1 top-0.5 text-[9px]">🔒</span>}
    </button>
  );
}

function Swatches({ items, onPick, lock, onLock, hint }: { items: { key: string; label: string; draw: (c: CanvasRenderingContext2D) => void }[]; onPick: (k: string) => void; lock: boolean; onLock: () => void; hint: string }) {
  return (
    <div className="space-y-1.5">
      <div className={`grid grid-cols-3 gap-2 sm:grid-cols-4 ${lock ? "opacity-60" : ""}`}>
        {items.map((it) => (
          <button key={it.key} type="button" onClick={() => (lock ? onLock() : onPick(it.key))} className="rounded-xl bg-paper p-1.5 text-center">
            <SwatchCanvas draw={it.draw} />
            <span className="block text-[11px] text-muted">
              {lock && "🔒 "}
              {it.label}
            </span>
          </button>
        ))}
      </div>
      <p className="text-[11px] text-muted">{hint}</p>
    </div>
  );
}

function SwatchCanvas({ draw }: { draw: (c: CanvasRenderingContext2D) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 100, 60);
    draw(ctx);
  });
  return <canvas ref={ref} width={200} height={120} className="mx-auto h-[60px] w-[100px]" />;
}

/** Tampilan halaman (baca saja) selebar wadahnya. */
export function KreatifView({ page, paper }: { page: JournalPage; paper: string }) {
  const fontTick = useJurnalFonts();
  const wrap = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const fit = () => setW(Math.min(760, wrap.current?.clientWidth ?? 320));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    const c = ref.current;
    if (!c || !w) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const draw = () => renderPage(c, page, paper, (w / PAGE_W) * dpr, draw);
    draw();
  }, [page, paper, w, fontTick]);
  return (
    <div ref={wrap} className="flex justify-center">
      <canvas ref={ref} className="rounded-xl border border-line shadow-soft" style={{ width: w, height: Math.round(w * (PAGE_H / PAGE_W)) }} />
    </div>
  );
}
