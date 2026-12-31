import { TargetCard } from "@/components/today/target-bar";
import { getTargetsNow } from "@/lib/target-server";

/** Target jualan dan target uang usaha, untuk halaman Bisnisku. */
export async function BizTargets() {
  const list = (await getTargetsNow().catch(() => [])).filter((n) => n.t.kind === "sell" || n.t.source?.startsWith("book:"));
  return list.length ? <div className="mt-4"><TargetCard list={list} title="Target usaha" /></div> : null;
}

/** Target yang dibuat untuk satu mimpi. */
export async function DreamTargets({ id }: { id: string }) {
  const list = (await getTargetsNow().catch(() => [])).filter((n) => n.t.dream_id === id);
  return list.length ? <div className="mt-6"><TargetCard list={list} title="Target untuk mimpi ini" /></div> : null;
}
