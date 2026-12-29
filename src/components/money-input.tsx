"use client";

import { useState } from "react";

export function MoneyInput({ name, placeholder, defaultValue, onValue, required, id, zero }: { name: string; placeholder?: string; defaultValue?: number; onValue?: (n: number) => void; required?: boolean; id?: string; /** Angka 0 boleh diisi dan terlihat. */ zero?: boolean }) {
  const fmt = (n: number) => (n ? n.toLocaleString("id-ID") : "");
  const [v, setV] = useState(zero && defaultValue === 0 ? "0" : fmt(defaultValue ?? 0));
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted">Rp</span>
      <input
        name={name}
        id={id}
        required={required}
        inputMode="numeric"
        className="input pl-10"
        placeholder={placeholder}
        value={v}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/[^\d]/g, "")) || 0;
          setV(zero && n === 0 && /\d/.test(e.target.value) ? "0" : fmt(n));
          onValue?.(n);
        }}
      />
    </div>
  );
}
