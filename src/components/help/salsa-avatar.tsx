/** Wajah Salsa, asisten bantuan EClub: lingkaran maroon dengan huruf S emas. */
export function SalsaAvatar({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.46 }}
      className={`relative grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-brand-deep font-bold text-gold shadow-soft ring-2 ring-gold/40 ${className}`}
    >
      S
      <span className="absolute -right-0.5 -bottom-0.5 h-[30%] w-[30%] rounded-full border-2 border-white bg-success" />
    </span>
  );
}
