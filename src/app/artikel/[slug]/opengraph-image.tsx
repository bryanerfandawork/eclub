import { ImageResponse } from "next/og";
import { getArticle } from "@/lib/articles";

export const alt = "Artikel EClub";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Gambar pratinjau saat link artikel dibagikan (WhatsApp, Facebook, dll.). */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug).catch(() => null);
  const title = a?.title ?? "Artikel EClub";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "linear-gradient(135deg, #6b1817 0%, #8b2220 60%, #a02a27 100%)", padding: "64px 72px", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 32, background: "#fff", color: "#8b2220", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 800 }}>E</div>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1 }}>EClub</div>
          {a?.category ? <div style={{ marginLeft: 16, fontSize: 24, color: "#c6a15b", fontWeight: 700, textTransform: "uppercase", letterSpacing: 3 }}>{a.category}</div> : null}
        </div>
        <div style={{ display: "flex", fontSize: title.length > 70 ? 54 : 64, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1.5, maxWidth: 1050 }}>{title}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 26, color: "rgba(255,255,255,0.8)" }}>
          <div style={{ display: "flex" }}>{a ? `${a.read_min} menit baca` : "Personal Growth Companion"}</div>
          <div style={{ display: "flex", color: "#c6a15b", fontWeight: 700 }}>eclub.co.id/artikel</div>
        </div>
      </div>
    ),
    size,
  );
}
