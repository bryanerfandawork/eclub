/** Pilihan di awal (dan bisa diubah kapan saja): bisnis milik sendiri atau "saya hanya mengelola". Data: shops.managed_only (SQL 107). */
export function ManagedChoice({ value }: { value?: boolean }) {
  const opts = [
    { v: "0", title: "Usaha saya sendiri", hint: "Uang, stok, dan laba ikut kekayaan bersih Anda." },
    { v: "1", title: "Saya hanya mengelola", hint: "Milik orang lain. Uang, stok, dan gajinya tidak masuk kekayaan Anda; hanya gaji/bagi hasil yang Anda terima." },
  ];
  return (
    <section className="card p-5 lg:p-6">
      <input type="hidden" name="managed_field" value="1" />
      <h2 className="font-bold text-heading">Siapa pemilik usaha ini?</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {opts.map((o) => (
          <label key={o.v} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand/5">
            <input type="radio" name="managed_only" value={o.v} defaultChecked={(value ? "1" : "0") === o.v} className="mt-1 h-4 w-4 accent-brand" />
            <span><b className="block text-sm text-heading">{o.title}</b><span className="text-xs text-muted">{o.hint}</span></span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Bisa diubah kapan saja di sini atau di Bisnis terhubung.</p>
    </section>
  );
}
