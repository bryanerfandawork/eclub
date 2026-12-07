/** Pesan ramah saat SQL fitur belum dijalankan. */
export function NeedSql({ n }: { n: string }) {
  return (
    <div className="card p-6 text-sm text-muted">
      <p className="font-bold text-heading">Sebentar lagi siap</p>
      <p className="mt-1">Fitur ini aktif setelah SQL {n} dijalankan di Supabase.</p>
    </div>
  );
}
