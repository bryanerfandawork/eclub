import { NextResponse } from "next/server";
import { getDueSoon } from "@/lib/networth-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Daftar tagihan aktif (untuk Catat › Cicilan & utang › pilih tagihan yang dibayar). */
export async function GET() {
  if (isDemoMode) {
    const { list } = await getDueSoon(400);
    return NextResponse.json({ debts: list.filter((d) => d.side === "debt").map((d) => ({ id: d.id, name: d.name, value: d.value, installment: d.installment ?? null })) });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("fin_assets").select("id, name, value, installment").eq("status", "active").eq("side", "debt").order("created_at").limit(50);
  if (error) return NextResponse.json({ debts: [] });
  return NextResponse.json({ debts: (data ?? []).map((d) => ({ id: d.id, name: d.name, value: Number(d.value), installment: d.installment == null ? null : Number(d.installment) })) });
}
