/**
 * Label keputusan untuk setiap hal yang butuh tindakan (Ridha, 15 Des 2026):
 * pengguna langsung tahu apa yang harus dipilih di kartu itu, mis. "Setujui atau Kembalikan".
 */
export function DecisionTag({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "danger" | "light" }) {
  const cls =
    tone === "danger" ? "bg-danger text-white" : tone === "light" ? "bg-white/90 text-heading" : "bg-gold text-heading";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      👉 {children}
    </span>
  );
}
