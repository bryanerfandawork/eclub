import { driveEclubStatus, driveRedirectUri, eclubToken, quota } from "@/lib/drive-eclub";

const gb = (n: number) => `${(n / 1024 ** 3).toFixed(n < 1024 ** 3 ? 2 : 1)} GB`;

/** Admin > Paket: status Drive EClub (tempat semua bukti member disimpan, SQL 080). */
export async function DriveEclubStatus({ clientId, apiKey }: { clientId: boolean; apiKey: boolean }) {
  const s = await driveEclubStatus();
  const t = s.ready ? await eclubToken() : null;
  const q = t ? await quota(t) : null;
  const pct = q?.limit ? Math.round((q.used / q.limit) * 100) : null;
  const checks = [
    { label: "SQL 080 dijalankan", ok: s.table },
    { label: "Google Client ID (bawah)", ok: clientId },
    { label: "GOOGLE_CLIENT_SECRET (Vercel)", ok: s.secret },
    { label: "Akun Drive terhubung", ok: !!t },
    { label: "Google API key (untuk backup file besar)", ok: apiKey },
  ];
  return (
    <section id="drive-eclub" className="card mb-5 scroll-mt-24 p-5 lg:p-6">
      <h2 className="font-bold text-heading">Drive EClub (penyimpanan bukti member)</h2>
      <p className="mt-1 text-xs text-muted">
        Semua bukti yang diupload member masuk ke Google Drive akun ini dan langsung bisa dibuka siapa saja yang punya link. File dikirim langsung dari HP member ke Google, tidak lewat server EClub. Bukti tugas dihapus 30 hari setelah diarsip, bukti keuangan 6 bulan setelah dicatat, kecuali member mem-backup ke Drive pribadinya. Selama belum terhubung, upload memakai Drive masing-masing member.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {checks.map((c) => (
          <li key={c.label} className={`rounded-full px-3 py-1 text-xs font-semibold ${c.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
            {c.ok ? "✓" : "✗"} {c.label}
          </li>
        ))}
      </ul>
      {t ? (
        <div className="mt-3 rounded-xl bg-paper p-3 text-sm">
          <p className="font-semibold text-heading">Terhubung: {s.email ?? "akun Google"}</p>
          {q && (
            <>
              <p className="mt-1 text-xs text-muted">
                Terpakai {gb(q.used)}
                {q.limit ? ` dari ${gb(q.limit)} (${pct}%)` : ""}
              </p>
              {q.limit ? (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                  <div className={`h-full ${pct! >= 85 ? "bg-danger" : "bg-brand"}`} style={{ width: `${Math.min(100, pct!)}%` }} />
                </div>
              ) : null}
              {pct !== null && pct >= 85 && <p className="mt-1 text-xs font-semibold text-danger">Hampir penuh. Tambah kapasitas lewat Google One di akun ini.</p>}
            </>
          )}
        </div>
      ) : s.email ? (
        <p className="mt-3 rounded-xl bg-danger/10 p-3 text-xs text-danger">Sambungan ke {s.email} terputus. Tekan Hubungkan lagi. Bila sering putus, ubah status aplikasi di Google Cloud ke &quot;In production&quot;.</p>
      ) : null}
      <a href="/api/admin/drive-eclub/connect" className="btn-primary mt-3 inline-flex py-2.5 text-sm">
        {t ? "Ganti akun Drive" : "Hubungkan Drive EClub"}
      </a>
      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer font-semibold text-heading">Langkah pertama kali (sekali saja)</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Google Cloud › Credentials › OAuth client (Web) yang dipakai EClub › tambahkan di <b>Authorized redirect URIs</b>: <code className="break-all">{driveRedirectUri()}</code></li>
          <li>Salin <b>Client secret</b> dari OAuth client itu ke Vercel › Settings › Environment Variables dengan nama <code>GOOGLE_CLIENT_SECRET</code>, lalu Redeploy.</li>
          <li>Google Cloud › OAuth consent screen (Audience) › <b>Publish app / In production</b>. Kalau masih &quot;Testing&quot;, sambungan putus tiap 7 hari.</li>
          <li>Google Cloud › Credentials › Create credentials › <b>API key</b>, batasi ke Google Drive API dan website https://www.eclub.co.id/*, lalu tempel di kolom &quot;Google API key&quot; di bawah. Dipakai untuk backup file besar (video).</li>
          <li>Tekan <b>Hubungkan Drive EClub</b>, masuk dengan akun Drive EClub, izinkan.</li>
        </ol>
      </details>
    </section>
  );
}
