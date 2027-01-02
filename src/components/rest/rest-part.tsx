import { FOODS } from "@/lib/avatar";
import { getAvatarState } from "@/lib/avatar-server";
import { getProfile } from "@/lib/data";
import { getFeedPlan, getMeals } from "@/lib/feed-plan-server";
import { panggil } from "@/lib/greet";
import { getRest } from "@/lib/rest-server";
import { nightNow } from "@/lib/rest";
import { isDemoMode } from "@/lib/supabase/config";
import { RestNight } from "./rest-night";

/** Layar istirahat di Taman. Siang hari tidak membaca apa pun. */
export async function RestPart() {
  if (!nightNow()) return null;
  const [rest, av, profile, plan, { meals }] = await Promise.all([getRest(), getAvatarState(), getProfile(), getFeedPlan(), getMeals()]);
  if (!rest) return null;
  return <RestNight key={rest.night} rest={rest} a={av.avatar} first={profile.full_name ? panggil(profile.full_name) : ""} plan={plan} eaten={FOODS.filter((f) => meals?.today.includes(f.key)).map((f) => f.key)} waiting={meals?.waiting.length ?? 0} auto={!!av.avatar.born_at || isDemoMode} />;
}
