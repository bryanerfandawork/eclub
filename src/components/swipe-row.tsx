"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Trash2 } from "lucide-react";

/**
 * Baris yang bisa digeser ke kiri/kanan untuk dihapus, seperti notifikasi HP. Laptop: tombol tempat sampah saat disorot.
 * Menggulir ke atas/bawah tetap milik browser (touch-action: pan-y). data-swipe-row dibaca AktivitasTabs supaya
 * geseran di sini tidak ikut memindahkan tab.
 */
export function SwipeRow({ children, onRemove, label }: { children: ReactNode; onRemove: () => void; label: string }) {
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const [gone, setGone] = useState(false);
  const g = useRef({ id: -1, x: 0, y: 0, t: 0, on: false, moved: false });

  const leave = (dir: number) => {
    setDrag(false);
    setGone(true);
    setDx(dir * window.innerWidth);
    onRemove();
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    g.current.moved = false;
    if (e.pointerType === "mouse" || !e.isPrimary || gone) return;
    g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, moved: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = g.current;
    if (s.id !== e.pointerId) return;
    const x = e.clientX - s.x, y = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(x) < 10 || Math.abs(x) < Math.abs(y) * 1.2) return;
      s.on = s.moved = true;
      setDrag(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDx(x);
  };
  const end = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const s = g.current;
    if (s.id !== e.pointerId) return;
    s.id = -1;
    if (!s.on) return;
    const x = e.clientX - s.x;
    const fast = Math.abs(x) / Math.max(1, e.timeStamp - s.t) > 0.5;
    if (!cancelled && Math.abs(x) > (fast ? 60 : e.currentTarget.offsetWidth * 0.35)) return leave(Math.sign(x));
    setDrag(false);
    setDx(0);
  };

  return (
    <div data-swipe-row className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${gone ? "grid-rows-[0fr]" : "grid-rows-[1fr]"}`}>
      <div className="group/row relative min-h-0 overflow-hidden rounded-xl">
        {dx !== 0 && (
          <div aria-hidden className={`absolute inset-0 flex items-center gap-2 rounded-xl bg-danger px-5 text-sm font-bold text-white ${dx < 0 ? "justify-end" : ""}`}>
            <Trash2 className="h-5 w-5" /> Hapus
          </div>
        )}
        <div
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={(e) => end(e)}
          onPointerCancel={(e) => end(e, true)}
          onClickCapture={(e) => {
            // Lepas jari setelah menggeser bukan berarti membuka.
            if (!g.current.moved) return;
            g.current.moved = false;
            e.preventDefault();
            e.stopPropagation();
          }}
          style={{ transform: dx ? `translateX(${dx}px)` : undefined, touchAction: "pan-y" }}
          className={`relative rounded-xl bg-white select-none [-webkit-touch-callout:none] ${drag ? "" : "transition-transform duration-200 motion-reduce:transition-none"}`}
        >
          {children}
        </div>
        <button
          type="button"
          aria-label={label}
          title="Hapus"
          onClick={() => leave(-1)}
          className="absolute right-2 bottom-2 grid h-8 w-8 place-items-center rounded-full bg-white text-muted opacity-0 shadow-sm ring-1 ring-line hover:text-danger focus-visible:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:none)]:pointer-events-none"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
