"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MoreHorizontal, Share, SquarePlus } from "lucide-react";
import { IOS_BROWSER_NAME, iosInfo, type IosInfo } from "@/lib/browser";

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{n}</span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

const ShareIcon = () => <Share className="inline h-4 w-4 align-[-2px] text-brand" />;
const DotsIcon = () => <MoreHorizontal className="inline h-4 w-4 align-[-2px] text-brand" />;

function CopyLink() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${location.origin}/aktifkan-notifikasi`);
          setDone(true);
          setTimeout(() => setDone(false), 2500);
        } catch {}
      }}
      className="btn-ghost mt-3 w-full py-2.5 text-sm"
    >
      {done ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {done ? "Tautan disalin, tempel di Safari" : "Salin tautan EClub"}
    </button>
  );
}

/** Langkah sesudah "Tambah ke Layar Utama", sama untuk semua browser. */
function AfterAdd({ start }: { start: number }) {
  return (
    <>
      <Step n={start}>
        Pastikan <b>Buka sebagai Aplikasi Web</b> menyala (kalau ada), lalu ketuk <b>Tambah</b>.
      </Step>
      <Step n={start + 1}>
        Tutup browser. Buka <b>ikon EClub</b> yang baru muncul di layar utama iPhone.
      </Step>
      <Step n={start + 2}>
        Masuk lagi dengan email dan kata sandi (cukup sekali), lalu ketuk <b>Aktifkan notifikasi</b> dan pilih <b>Izinkan</b>.
      </Step>
    </>
  );
}

/**
 * Panduan menyalakan notifikasi di iPhone/iPad, menyesuaikan browser yang sedang dipakai.
 * Aturan Apple: notifikasi web hanya bisa diizinkan dari ikon EClub di layar utama (iOS 16.4+).
 */
export function IosPushGuide({ compact = false }: { compact?: boolean }) {
  const [info, setInfo] = useState<IosInfo | null | undefined>(undefined);
  useEffect(() => setInfo(iosInfo()), []);
  if (!info) return null;

  const badge = (
    <p className="inline-flex rounded-full bg-paper px-3 py-1 text-xs font-semibold text-muted">
      Terdeteksi: iPhone · {info.browser === "inapp" ? "dibuka dari aplikasi lain" : IOS_BROWSER_NAME[info.browser]}
    </p>
  );

  if (info.old)
    return (
      <div className="mt-4 space-y-3 text-sm text-ink">
        {badge}
        <p className="leading-relaxed">
          iPhone Anda masih memakai iOS {Math.floor(info.version ?? 0)}. Notifikasi EClub butuh <b>iOS 16.4 atau lebih baru</b>.
        </p>
        <ol className="space-y-3">
          <Step n={1}>
            Buka <b>Pengaturan</b> &gt; <b>Umum</b> &gt; <b>Pembaruan Perangkat Lunak</b>, lalu perbarui iPhone.
          </Step>
          <Step n={2}>Setelah selesai, buka lagi halaman ini.</Step>
        </ol>
      </div>
    );

  return (
    <div className={`${compact ? "mt-3" : "mt-4"} space-y-3 text-sm text-ink`}>
      {badge}
      {info.browser === "inapp" ? (
        <>
          <p className="leading-relaxed">
            Anda membuka EClub dari dalam aplikasi lain (misalnya WhatsApp, Instagram, atau Gmail). Dari sini EClub belum bisa dipasang. Pindah ke Safari dulu:
          </p>
          <ol className="space-y-3">
            <Step n={1}>
              Ketuk <DotsIcon /> atau ikon kompas di pojok layar, pilih <b>Buka di Safari</b> (atau <b>Buka di browser</b>). Kalau tidak ada, salin tautan di bawah lalu tempel di Safari.
            </Step>
            <Step n={2}>
              Di Safari, ketuk <b>Bagikan</b> <ShareIcon /> (di bawah layar; kalau tidak terlihat, ketuk <DotsIcon /> dulu).
            </Step>
            <Step n={3}>
              Gulir ke bawah, pilih <b>Tambah ke Layar Utama</b> <SquarePlus className="inline h-4 w-4 align-[-2px] text-brand" />.
            </Step>
            <AfterAdd start={4} />
          </ol>
          <CopyLink />
        </>
      ) : info.browser === "safari" ? (
        <ol className="space-y-3">
          <Step n={1}>
            Ketuk tombol <b>Bagikan</b> <ShareIcon /> di bawah layar Safari. Kalau tidak terlihat, ketuk <DotsIcon /> (titik tiga) di pojok bawah dulu.
          </Step>
          <Step n={2}>
            Gulir ke bawah, pilih <b>Tambah ke Layar Utama</b> <SquarePlus className="inline h-4 w-4 align-[-2px] text-brand" />.
          </Step>
          <AfterAdd start={3} />
        </ol>
      ) : (
        <>
          <p className="leading-relaxed text-muted">Tidak perlu pindah ke Safari, {IOS_BROWSER_NAME[info.browser]} juga bisa.</p>
          <ol className="space-y-3">
            <Step n={1}>
              {info.browser === "chrome" ? (
                <>
                  Ketuk ikon <b>Bagikan</b> <ShareIcon /> di sebelah kanan kolom alamat (atas). Kalau tidak ada, ketuk <DotsIcon /> (titik tiga) &gt; <b>Bagikan</b>.
                </>
              ) : (
                <>
                  Ketuk menu <DotsIcon /> atau <b>☰</b> di bawah layar, lalu pilih <b>Bagikan</b> <ShareIcon />.
                </>
              )}
            </Step>
            <Step n={2}>
              Gulir ke bawah, pilih <b>Tambah ke Layar Utama</b> <SquarePlus className="inline h-4 w-4 align-[-2px] text-brand" />.
            </Step>
            <AfterAdd start={3} />
          </ol>
          <p className="rounded-xl bg-paper p-3 text-xs leading-relaxed text-muted">
            Tidak ada pilihan &quot;Tambah ke Layar Utama&quot;? Berarti iPhone atau {IOS_BROWSER_NAME[info.browser]} perlu diperbarui. Cara paling pasti: buka eclub.co.id di Safari lalu ikuti langkah yang sama.
          </p>
        </>
      )}
      {!compact && (
        <p className="text-xs leading-relaxed text-muted">
          Kenapa harus begini? Aturan Apple: di iPhone, notifikasi dari situs hanya bisa aktif kalau situsnya dipasang di layar utama. Setelah terpasang, EClub juga terbuka layar penuh seperti aplikasi.
        </p>
      )}
    </div>
  );
}
