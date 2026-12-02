-- 043 · Sembunyikan course yang belum siap.
-- Course yang masih punya lesson tanpa video (atau belum punya lesson sama sekali) dijadikan Draf,
-- sehingga tidak tampil ke member. Setelah semua videonya diisi di Admin > Course, pilih status "Terbit" lagi.
-- Aman dijalankan ulang.

update public.courses c
set status = 'draft'
where c.status = 'published'
  and (
    not exists (select 1 from public.lessons l where l.course_id = c.id)
    or exists (
      select 1 from public.lessons l
      where l.course_id = c.id
        and not exists (select 1 from public.lesson_videos v where v.lesson_id = l.id)
    )
  );

-- Cek hasilnya: daftar course, status, dan jumlah lesson yang sudah ada videonya.
select c.title, c.status,
  (select count(*) from public.lessons l where l.course_id = c.id) as lesson,
  (select count(*) from public.lessons l join public.lesson_videos v on v.lesson_id = l.id where l.course_id = c.id) as sudah_video
from public.courses c
order by c.sort, c.title;
