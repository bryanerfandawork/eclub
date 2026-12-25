import { CATEGORY_GROUPS } from "@/lib/shop";

/** Pilihan kategori toko, dikelompokkan supaya mudah dicari di HP. */
export function CategoryOptions({ skip = [] }: { skip?: string[] }) {
  return CATEGORY_GROUPS.map((g) => {
    const items = g.items.filter((c) => !skip.includes(c.key));
    return items.length ? <optgroup key={g.label} label={g.label}>{items.map((c) => <option key={c.key} value={c.key}>{c.emoji} {c.label}</option>)}</optgroup> : null;
  });
}
