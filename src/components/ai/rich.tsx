/** Tampilkan jawaban AI dengan rapi tanpa library tambahan: **tebal**, poin, dan baris baru. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((raw, i) => {
        const bullet = /^\s*([-*•]|\d+[.)])\s+/.exec(raw);
        const line = raw.replace(/^#{1,6}\s*/, "").replace(/^\s*[-*•]\s+/, "");
        const parts = line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith("**") && part.endsWith("**") ? <b key={j}>{part.slice(2, -2)}</b> : part));
        if (!raw.trim()) return <span key={i} className="block h-2" />;
        return bullet && !/^\s*\d/.test(bullet[1]) ? (
          <span key={i} className="flex gap-2">
            <span className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
            <span>{parts}</span>
          </span>
        ) : (
          <span key={i} className={`block ${/^#{1,6}\s/.test(raw) ? "mt-1 font-bold text-heading" : ""}`}>
            {parts}
          </span>
        );
      })}
    </>
  );
}
