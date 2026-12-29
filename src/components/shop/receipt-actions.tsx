"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bluetooth, ImageIcon, Loader2, Printer, Send } from "lucide-react";
import { toast } from "@/components/toast";
import { btConnect, btError, btName, btPrint, btSupported, isAndroid, isIos, rawbtPrint, serialPick, serialPrint, serialReady, serialSupported } from "@/lib/bt-printer";
import { drawReceipt, drawThermal, loadLogo, logoBits, logoRaster } from "@/lib/receipt-image";
import { escpos, receiptLines, receiptPlain, receiptWa, type Paper, type ReceiptData } from "@/lib/receipt";

const AUTO = "eclub_print_auto";
/** Cara cetak yang terakhir berhasil di perangkat ini, supaya berikutnya cukup satu ketukan. */
const VIA = "eclub_print_via";
type Via = "serial" | "ble" | "rawbt";
const readVia = (): Via | null => {
  try {
    const v = localStorage.getItem(VIA);
    return v === "serial" || v === "ble" || v === "rawbt" ? v : null;
  } catch {
    return null;
  }
};
const readFlag = (k: string) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
};
const saveFlag = (k: string, on: boolean) => {
  try {
    localStorage.setItem(k, on ? "1" : "0");
  } catch {}
};

type Shot = { url: string; blob: Blob | null; raster: number[]; /** Tiruan hasil cetak thermal. */ paper: string };
/** Gambar nota berlogo + logo versi printer. null = masih disiapkan. */
function useShot(data: ReceiptData, paper: Paper) {
  const [shot, setShot] = useState<Shot | null>(null);
  const job = useRef<Promise<Shot | null>>(Promise.resolve(null));
  const key = JSON.stringify(data);
  useEffect(() => {
    let live = true;
    job.current = (async () => {
      const logo = await loadLogo(data.logo);
      await document.fonts?.ready;
      try {
        const c = drawReceipt(data, logo);
        const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
        const bits = logo ? logoBits(logo, paper, data.look) : null;
        const s = { url: c.toDataURL("image/png"), blob, raster: bits ? logoRaster(bits) : [], paper: drawThermal(receiptLines(data, paper), bits, paper).toDataURL("image/png") };
        if (live) setShot(s);
        return s;
      } catch {
        return null;
      }
    })();
    return () => { live = false; };
    // Isi nota dibandingkan lewat key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, paper]);
  return { shot, wait: () => job.current };
}

/** Kirim nota ke WhatsApp dan cetak: printer Bluetooth, RawBT (Android), atau printer biasa. */
export function ReceiptActions({ data, wa, paper = 58, autoPrint = false }: { data: ReceiptData; wa?: string | null; paper?: Paper; /** Cetak sendiri setelah transaksi, bila kasir menyalakannya dan printer sudah tersambung. */ autoPrint?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [env, setEnv] = useState<{ bt: boolean; serial: boolean; android: boolean; ios: boolean } | null>(null);
  const [via, setVia] = useState<Via | null>(null);
  const [choose, setChoose] = useState(false);
  const [auto, setAuto] = useState(false);
  const [err, setErr] = useState("");
  const { shot, wait } = useShot(data, paper);
  const bytes = useMemo(() => escpos(receiptLines(data, paper), shot?.raster), [data, paper, shot]);
  const phone = (wa ?? "").replace(/\D/g, "").replace(/^0/, "62");

  /** pick = pilih printernya lagi. Pemilihan harus terjadi langsung setelah ketukan, jadi sebelum menyiapkan logo. */
  const print = async (how: Via, pick = false) => {
    setErr("");
    if (how === "rawbt") {
      remember(how);
      return rawbtPrint(bytes);
    }
    setBusy(true);
    try {
      if (how === "serial" && (pick || !(await serialReady()))) await serialPick();
      if (how === "ble" && (pick || !btName())) await btConnect();
      const out = escpos(receiptLines(data, paper), (await wait())?.raster);
      await (how === "serial" ? serialPrint(out) : btPrint(out));
      remember(how);
      toast("Nota terkirim ke printer ✓");
    } catch (e) {
      const m = btError(e);
      if (m) {
        setErr(m);
        setChoose(true);
      }
    } finally {
      setBusy(false);
    }
  };
  const remember = (how: Via) => {
    setVia(how);
    setChoose(false);
    try {
      localStorage.setItem(VIA, how);
    } catch {}
  };

  /** Bagikan gambar nota (WhatsApp, simpan, dll). Bila HP tidak bisa berbagi gambar, gambarnya diunduh. */
  const share = async () => {
    if (!shot?.blob) return;
    const file = new File([shot.blob], `nota-${data.code}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const a = document.createElement("a");
    a.href = shot.url;
    a.download = file.name;
    a.click();
    toast("Gambar nota tersimpan ✓");
  };

  useEffect(() => {
    setEnv({ bt: btSupported(), serial: serialSupported(), android: isAndroid(), ios: isIos() });
    const last = readVia();
    setVia(last);
    const on = readFlag(AUTO);
    setAuto(on);
    // Cetak sendiri hanya bila printernya sudah diizinkan, karena memilih printer butuh ketukan.
    if (autoPrint && on && last === "ble" && btName()) print("ble");
    if (autoPrint && on && last === "serial") serialReady().then((ok) => { if (ok) print("serial"); });
    // Hanya sekali saat nota muncul.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const direct = !!env && (env.bt || env.serial || env.android);
  const ways: { k: Via; show?: boolean; t: string; d: string }[] = [
    { k: "serial", show: env?.serial, t: "Printer yang sudah tersambung", d: env?.android ? "Namanya sudah ada di Bluetooth HP / tablet, misalnya RPP02N. Coba ini dulu." : "Printer yang sudah dipasangkan ke laptop." },
    { k: "ble", show: env?.bt, t: "Cari printer di sekitar", d: "Untuk printer yang belum pernah dipasangkan." },
    { k: "rawbt", show: env?.android, t: "Lewat aplikasi RawBT", d: "Cadangan kalau cara lain gagal. Di aplikasi RawBT, pilih dulu printernya dan coba cetak dari sana." },
  ];
  return (
    <div className="space-y-2 print:hidden">
      <div className="grid grid-cols-2 gap-2">
        <a href={`https://wa.me/${phone}?text=${encodeURIComponent(receiptWa(data))}`} target="_blank" rel="noopener noreferrer" className="btn py-3 text-white" style={{ background: "#25D366" }}>
          <Send className="h-4 w-4" /> {data.bill ? "Kirim tagihan" : "Nota ke WA"}
        </a>
        {direct ? (
          <button type="button" disabled={busy} onClick={() => (via ? print(via) : setChoose(!choose))} className="btn-ghost py-3">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bluetooth className="h-4 w-4" />} Cetak nota
          </button>
        ) : (
          <button type="button" onClick={() => window.print()} className="btn-ghost py-3"><Printer className="h-4 w-4" /> Cetak nota</button>
        )}
      </div>
      <button type="button" disabled={!shot?.blob} onClick={share} className="btn-ghost w-full py-3 disabled:opacity-50"><ImageIcon className="h-4 w-4" /> Kirim gambar nota</button>
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-left text-xs font-semibold text-danger">{err}</p>}
      {direct && choose && (
        <div className="space-y-1.5 rounded-2xl border border-line p-3 text-left">
          <p className="text-sm font-bold text-heading">Mau cetak lewat mana?</p>
          <p className="text-xs text-muted">Nyalakan printernya dulu. Pilihan yang berhasil akan diingat.</p>
          {ways.filter((w) => w.show).map((w) => (
            <button key={w.k} type="button" disabled={busy} onClick={() => print(w.k, true)} className="block w-full rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand/40 disabled:opacity-50">
              <b className="block text-sm text-heading">{w.t}</b>
              <span className="text-xs text-muted">{w.d}</span>
            </button>
          ))}
          {env?.android && !env.serial && <p className="text-xs text-muted">Printernya sudah tersambung di Bluetooth tapi tidak bisa mencetak? Perbarui Chrome di Play Store, lalu buka halaman ini lagi.</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-left text-xs text-muted">
        {direct && via && (
          <>
            <button type="button" onClick={() => setChoose(!choose)} className="font-semibold text-brand">Ganti printer</button>
            {via !== "rawbt" && <label className="flex items-center gap-1.5"><input type="checkbox" checked={auto} onChange={(e) => { setAuto(e.target.checked); saveFlag(AUTO, e.target.checked); }} /> Cetak otomatis tiap transaksi</label>}
          </>
        )}
        {direct && <button type="button" onClick={() => window.print()} className="font-semibold text-brand">Printer biasa / PDF</button>}
        {env?.ios && <span>iPhone belum bisa langsung ke printer Bluetooth. Kirim nota lewat WhatsApp, atau pakai printer AirPrint.</span>}
      </div>
      <PrintSheet text={receiptPlain(data, paper)} image={shot?.url} paper={paper} />
    </div>
  );
}

/** Nota untuk cetak lewat peramban: saat mencetak, hanya nota ini yang tampil. */
function PrintSheet({ text, image, paper }: { text: string; image?: string; paper: Paper }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return null;
  return createPortal(
    <div className="nota-cetak">
      <style>{`.nota-cetak{display:none}@media print{body>*:not(.nota-cetak){display:none!important}.nota-cetak{display:block}@page{margin:2mm}}`}</style>
      {image ? <img src={image} alt={text} style={{ width: `${paper - 8}mm` }} /> : <pre style={{ fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: paper === 80 ? "9.5pt" : "8pt", lineHeight: 1.3, color: "#000", width: `${paper}mm`, whiteSpace: "pre" }}>{text}</pre>}
    </div>,
    document.body,
  );
}

/** Pratinjau nota: gambar untuk WhatsApp, atau (thermal) tiruan hasil printer Bluetooth. */
export function ReceiptPreview({ data, paper = 58, thermal = false }: { data: ReceiptData; paper?: Paper; thermal?: boolean }) {
  const { shot } = useShot(data, paper);
  if (!shot) return <p className="py-6 text-center text-xs text-muted"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></p>;
  return <img src={thermal ? shot.paper : shot.url} alt={receiptPlain(data, paper)} className="mx-auto w-full max-w-xs rounded-xl border border-line shadow-soft" />;
}
