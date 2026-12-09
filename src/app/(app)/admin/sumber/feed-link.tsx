"use client";

import { useState } from "react";

/** Link rahasia + rumus Google Sheets, dengan tombol salin. */
export function FeedLink({ url }: { url: string }) {
  const formula = `=IMPORTDATA("${url}")`;
  return (
    <div className="mt-3 space-y-2">
      <Copy label="Rumus untuk sel A1 Google Sheet" value={formula} />
      <Copy label="Link CSV (semua data sejak 1 Des 2026)" value={url} />
    </div>
  );
}

function Copy({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div>
      <p className="text-xs font-semibold text-heading">{label}</p>
      <div className="mt-1 flex gap-2">
        <input readOnly value={value} className="input min-w-0 flex-1 py-1.5 text-xs" onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          className="btn-primary shrink-0 px-3 py-1.5 text-xs"
          onClick={() => navigator.clipboard.writeText(value).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })}
        >
          {ok ? "Tersalin ✓" : "Salin"}
        </button>
      </div>
    </div>
  );
}
