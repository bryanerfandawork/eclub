import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getBooks, getPockets } from "./finance-server";
import { isEntrusted } from "./finance";
import { getMyShops } from "./shop-server";

/**
 * Usaha yang hasilnya milik saya, dan yang hanya saya kelola (Ridha, 31 Des 2026).
 * Hanya dikelola = operator di usaha orang lain, bisnis bertanda "Saya hanya mengelola",
 * atau buku usahanya bertanda "hanya dikelola". Hasil jualannya bukan uang saya:
 * jangan dipakai untuk saran target, fokus minggu, atau saran AI.
 */
export const getOwnBiz = cache(async (): Promise<{ own: string[]; managed: { id: string; name: string }[]; managedBooks: Set<string> }> => {
  if (isDemoMode) return { own: [], managed: [], managedBooks: new Set() };
  const supabase = await createClient();
  const [{ list }, books, pockets] = await Promise.all([getMyShops(), getBooks(), getPockets()]);
  const managedBooks = new Set(books.filter((b) => b.kind === "business" && isEntrusted(b)).map((b) => b.id));
  const mine = list.filter((x) => x.mine).map((x) => x.id);
  if (!list.length) return { own: [], managed: [], managedBooks };
  const [flags, links] = mine.length
    ? await Promise.all([supabase.from("shops").select("id, pocket_id, managed_only").in("id", mine), supabase.from("shop_links").select("shop_id, ref_id").eq("kind", "book").in("shop_id", mine)])
    : [null, null];
  const held = new Set<string>();
  for (const s of (flags?.data ?? []) as { id: string; pocket_id: string | null; managed_only: boolean | null }[]) {
    const book = s.pocket_id ? pockets.find((p) => p.id === s.pocket_id)?.book_id : null;
    if (s.managed_only || (book && managedBooks.has(book))) held.add(s.id);
  }
  for (const l of (links?.data ?? []) as { shop_id: string; ref_id: string }[]) if (managedBooks.has(l.ref_id)) held.add(l.shop_id);
  return { own: mine.filter((id) => !held.has(id)), managed: list.filter((x) => !x.mine || held.has(x.id)).map((x) => ({ id: x.id, name: x.name })), managedBooks };
});
