import { redirect } from "next/navigation";
import { getJourney } from "@/lib/steps-server";

export const dynamic = "force-dynamic";

/** Pintu masuk aplikasi: setup 5 langkah selesai → Hari ini, belum selesai → Home (dashboard). */
export default async function StartPage() {
  const j = await getJourney();
  redirect(j.setupDone ? "/today" : "/dashboard");
}
