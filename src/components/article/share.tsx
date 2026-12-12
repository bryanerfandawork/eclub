"use client";

import { useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";

/** Tombol bagikan artikel. Link membawa utm_* supaya pendaftar dari artikel tercatat di Admin > Sumber. */
export function ArticleShare({ url, title, slug }: { url: string; title: string; slug: string }) {
  const [copied, setCopied] = useState(false);
  const tagged = (source: string) => `${url}?utm_source=${source}&utm_medium=artikel&utm_campaign=${encodeURIComponent(slug)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`${title}\n\n${tagged("whatsapp")}`)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(tagged("salin"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* abaikan */
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-heading">Bagikan:</span>
      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn border border-line bg-white py-1.5 text-sm text-heading hover:border-brand/40">
        <MessageCircle className="h-4 w-4 text-success" /> WhatsApp
      </a>
      <button type="button" onClick={copy} className="btn border border-line bg-white py-1.5 text-sm text-heading hover:border-brand/40">
        {copied ? <Check className="h-4 w-4 text-success" /> : <Link2 className="h-4 w-4 text-brand" />} {copied ? "Link tersalin" : "Salin link"}
      </button>
    </div>
  );
}
