import { Star } from "lucide-react";

/** Bintang 1-5 (hanya tampilan). */
export function Stars({ n, className = "h-3.5 w-3.5" }: { n: number; className?: string }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${n.toLocaleString("id-ID")} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`${className} ${i <= Math.round(n) ? "fill-gold text-gold" : "text-line"}`} />)}
    </span>
  );
}
