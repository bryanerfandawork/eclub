import Link from "next/link";
import { CourseCover } from "@/components/course-cover";
import { ACCESS_LABEL, courseVideoStats, listCourses } from "@/lib/lms";
import { CourseForm } from "./course-form";

export const metadata = { title: "Admin · Course" };

export default async function AdminCourses() {
  const courses = await listCourses(true);
  const stats = await courseVideoStats(courses.map((c) => c.id));
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="space-y-3 lg:col-span-2">
        <h2 className="font-bold text-heading">Semua course ({courses.length})</h2>
        <p className="rounded-xl bg-gold-soft px-4 py-3 text-xs leading-relaxed text-heading">
          Hanya course berstatus <b>Terbit</b> yang tampil ke member (Learning Center, halaman Kelas, rekomendasi Growth Stage, Taman Tumbuh, dan landing). Course baru bisa diterbitkan setelah <b>semua lesson sudah ada videonya</b>.
        </p>
        {courses.map((c) => {
          const st = stats[c.id] ?? { total: 0, withVideo: 0 };
          const ready = st.total > 0 && st.withVideo === st.total;
          return (
          <Link key={c.id} href={`/admin/kursus/${c.id}`} className="card flex items-center gap-3 overflow-hidden p-3 hover:shadow-lift">
            <div className="w-24 shrink-0 overflow-hidden rounded-lg">
              <CourseCover url={c.cover_url} title={c.title} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-heading">{c.title}</p>
              <p className="text-xs text-muted">
                <span className={c.status === "published" ? "font-semibold text-success" : "font-semibold text-danger"}>{c.status === "published" ? "Terbit" : "Draf"}</span> · {ACCESS_LABEL[c.access]}
              </p>
              <p className="text-xs text-muted">
                Video {st.withVideo}/{st.total} lesson{c.status === "draft" && ready ? " · siap diterbitkan" : ""}
              </p>
            </div>
          </Link>
          );
        })}
        {courses.length === 0 && <p className="text-sm text-muted">Belum ada course.</p>}
      </section>
      <section className="lg:col-span-3">
        <h2 className="mb-3 font-bold text-heading">Buat course baru</h2>
        <CourseForm />
      </section>
    </div>
  );
}
