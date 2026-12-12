"use client";

import { useEffect } from "react";
import { UTM_FIRST, UTM_KEYS, UTM_LAST, sourceFromReferrer, type Utm } from "@/lib/acquisition";

/**
 * Simpan sumber kunjungan (utm_* di link, atau asal Instagram/TikTok/dll.) ke cookie 30 hari.
 * eclub_utm_first tidak pernah ditimpa; eclub_utm_last ditimpa tiap ada sumber baru.
 * Dibaca server saat akun dibuat / data diri dilengkapi (src/lib/acquisition-server.ts).
 */
export function UtmCapture() {
  useEffect(() => {
    try {
      const p = new URLSearchParams(location.search);
      const utm: Utm = {};
      for (const k of UTM_KEYS) {
        const v = p.get(k);
        if (v) utm[k] = v.toLowerCase().trim().slice(0, 100);
      }
      if (!utm.utm_source && document.referrer && !document.referrer.includes(location.hostname)) {
        const s = sourceFromReferrer(document.referrer);
        if (s) {
          utm.utm_source = s;
          utm.utm_medium = "referral";
        }
      }
      // Datang ke artikel tanpa sumber (mis. dibuka dari grup WA tanpa tanda): catat sebagai pembaca artikel,
      // hanya bila belum ada sumber lain tersimpan.
      const hasFirst = document.cookie.split("; ").some((c) => c.startsWith(`${UTM_FIRST}=`));
      const art = location.pathname.match(/^\/artikel\/([^/]+)/);
      if (!utm.utm_source && art && !hasFirst) {
        utm.utm_source = "artikel";
        utm.utm_medium = "organik";
        utm.utm_campaign = decodeURIComponent(art[1]).toLowerCase().slice(0, 100);
      }
      if (!utm.utm_source) return;
      utm.landing_page = location.pathname.slice(0, 200);
      utm.ts = new Date().toISOString();
      const v = encodeURIComponent(JSON.stringify(utm));
      const domain = /(^|\.)eclub\.co\.id$/.test(location.hostname) ? "; domain=.eclub.co.id" : "";
      const opt = `; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax${domain}${location.protocol === "https:" ? "; Secure" : ""}`;
      document.cookie = `${UTM_LAST}=${v}${opt}`;
      if (!hasFirst) document.cookie = `${UTM_FIRST}=${v}${opt}`;
    } catch {
      /* abaikan */
    }
  }, []);
  return null;
}
