import { routeValue, type MoneyRoute } from "@/lib/ws-money";

/** Pilihan "Masuk ke / Dari kantong" di laporan uang tugas: kantong usaha, atau QRIS yang masuk ke rekening pribadi (SQL 121). */
export function MoneyTarget({ dir, pockets, routes = [] }: { dir: "in" | "out"; pockets: { id: string; name: string }[]; routes?: MoneyRoute[] }) {
  const qris = dir === "in" ? routes : [];
  return (
    <label className="block">
      <span className="text-xs text-muted">{dir === "in" ? (qris.length ? "Uangnya masuk ke mana?" : "Masuk ke kantong") : "Dari kantong"}</span>
      <select key={dir} name="pocket" required className="input text-sm" defaultValue={qris.length ? "" : pockets[0]?.id}>
        {qris.length > 0 && (
          <option value="" disabled>
            Pilih dulu
          </option>
        )}
        {pockets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        {qris.map((r) => (
          <option key={r.id} value={routeValue(r.id)}>
            📲 {r.name} (di-ACC {r.holder})
          </option>
        ))}
      </select>
    </label>
  );
}
