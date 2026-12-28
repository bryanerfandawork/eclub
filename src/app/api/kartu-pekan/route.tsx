import { panggil } from "@/lib/greet";
import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { ImageResponse } from "next/og";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { getAvatarState } from "@/lib/avatar-server";
import { getConsistency, getProfile } from "@/lib/data";
import { getGame } from "@/lib/game-server";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/** Satori hanya menerima elemen dasar di dalam <svg>: buka semua komponen & fragment jadi elemen biasa. */
function flat(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.map(flat);
  if (!isValidElement(node)) return node;
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (el.type === Fragment) return flat(el.props.children);
  // <text> di dalam svg belum didukung satori; hiasan huruf kecil cukup dilewati.
  if (el.type === "text") return null;
  if (typeof el.type === "function") return flat((el.type as (p: unknown) => ReactNode)(el.props));
  const { children, ...rest } = el.props;
  return { ...el, props: { ...rest, children: flat(children) } } as ReactElement;
}

const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

/** Gambar Kartu Pekan Ini (1080x1350) untuk dibagikan. Hanya untuk member yang masuk. Tanpa emoji (tidak perlu unduh font dari luar). */
export async function GET() {
  if (!isDemoMode) {
    const me = await getMe();
    if (!me.user) return new Response("Silakan masuk", { status: 401 });
  }
  const [cons, av, game, profile] = await Promise.all([getConsistency(), getAvatarState(), getGame(), getProfile()]);
  const w = cons.week7;
  if (!w) return new Response("Belum ada data", { status: 404 });
  const first = panggil(profile.full_name);
  const stats = [
    ["#D4A53A", w.done, "rencana selesai"],
    ["#7BC47F", w.habits, "kebiasaan"],
    ["#F29BB0", w.syukur, "catatan syukur"],
    ["#8DC2EE", w.moneyDays, "hari lapor uang"],
  ] as const;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", background: "linear-gradient(160deg, #2A1416 0%, #6b1817 45%, #8b2220 100%)", color: "#fff", fontFamily: "sans-serif", padding: "70px 70px 60px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 56, height: 56, borderRadius: 28, background: "#fff", color: "#8b2220", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, fontWeight: 800 }}>E</div>
          <div style={{ fontSize: 36, fontWeight: 800 }}>EClub · Kartu Pekan Ini</div>
        </div>
        <div style={{ display: "flex", marginTop: 14, fontSize: 30, color: "#D4A53A", fontWeight: 700 }}>
          {fmt(w.from)} – {fmt(w.to)}
        </div>
        <div style={{ display: "flex", marginTop: 20 }}>
          {flat(<TemanTumbuh a={av.avatar} mood="girang" size={360} still />)}
        </div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 800, marginTop: 6 }}>
          {first ? `${first}: ` : ""}{w.activeDays}/7 hari
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.8)", marginTop: 6 }}>
          {w.fullDays} hari lengkap · +{w.points} poin · Level {game.level.level} {game.level.title} · api {cons.streak} hari
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 40 }}>
          {stats.map(([e, n, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 210, padding: "22px 10px", borderRadius: 28, background: "rgba(255,255,255,0.1)" }}>
              <div style={{ display: "flex", width: 22, height: 22, borderRadius: 11, background: e }} />
              <div style={{ display: "flex", fontSize: 56, fontWeight: 800 }}>{n}</div>
              <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.75)" }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 30, color: "#D4A53A", fontWeight: 700 }}>Tumbuh bareng di eclub.co.id</div>
      </div>
    ),
    { width: 1080, height: 1350 },
  );
}
