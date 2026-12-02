"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label = "Salin tautan" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setOk(true);
    setTimeout(() => setOk(false), 1800);
  };
  return (
    <button type="button" onClick={copy} className="btn border border-line bg-white px-3 py-2 text-sm text-heading hover:bg-paper">
      {ok ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {ok ? "Tersalin" : label}
    </button>
  );
}
