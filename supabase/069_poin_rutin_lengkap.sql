-- EClub tahap 69: SEMUA PENGATURAN POIN CHECKLIST IKUT KE TUGAS RUTIN & TEMPLATE.
--   Selain wajib bukti (SQL 068), CC orang dan deadline per poin sekarang ikut ke setiap jadwal Tugas Rutin
--   dan ke template. Ditulis di akhir teks poin, mis. "Foto etalase (bukti: foto) (cc: @rina) (deadline: +1 hari)".
--   CC hanya dipasang kalau orangnya anggota aktif aktivitas itu. Deadline = tanggal tugas + N hari.
-- Butuh SQL 065 & 068. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

create or replace function public.ws_items_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_m text[]; v_key text; v_val text; v_uid uuid; v_base date; v_n int; i int;
begin
  -- Pengaturan poin dari template / Tugas Rutin, ditulis di akhir teks (urutan bebas):
  --   "Foto etalase (bukti: foto) (cc: @rina) (deadline: +1 hari)"
  --   bukti → proof_kind · cc → assignee_id (harus anggota aktif; kalau bukan, diabaikan) · deadline → tanggal tugas + N hari.
  if tg_op = 'INSERT' or new.title is distinct from old.title then
    for i in 1..4 loop
      v_m := regexp_match(new.title, '\s*\(\s*(bukti|cc|deadline)\s*:\s*([^()]*?)\s*\)\s*$', 'i');
      exit when v_m is null;
      v_key := lower(v_m[1]);
      v_val := btrim(v_m[2]);
      new.title := btrim(regexp_replace(new.title, '\s*\(\s*(bukti|cc|deadline)\s*:[^()]*\)\s*$', '', 'i'));
      if v_key = 'bukti' then
        v_val := case lower(v_val) when 'file' then 'dokumen' when 'teks' then 'catatan' else lower(v_val) end;
        if v_val in ('foto', 'video', 'dokumen', 'link', 'catatan', 'angka', 'lokasi') then new.proof_kind := v_val; end if;
      elsif v_key = 'cc' then
        v_uid := null;
        select m.user_id into v_uid
          from public.workspace_members m left join public.profiles p on p.id = m.user_id
          where m.workspace_id = new.workspace_id and m.status = 'active'
            and (m.user_id::text = v_val or (p.username is not null and lower(p.username) = lower(ltrim(v_val, '@'))))
          limit 1;
        if v_uid is not null then new.assignee_id := v_uid; end if;
      elsif v_key = 'deadline' then
        v_n := case when v_val ~* '(hari (ini|itu)|^h$|^0$)' then 0 else nullif(substring(v_val from '\d{1,3}'), '')::int end;
        if v_n is not null then
          select t.plan_date into v_base from public.ws_tasks t where t.id = new.task_id;
          if v_base is not null then new.plan_date := v_base + least(v_n, 365); end if;
        end if;
      end if;
    end loop;
    new.title := left(new.title, 160);
  end if;
  -- "# Konten" → judul grup "Konten".
  if tg_op = 'INSERT' and not new.is_heading and new.title ~ '^#+\s*\S' then
    new.is_heading := true;
    new.title := left(btrim(regexp_replace(new.title, '^#+\s*', '')), 160);
  end if;
  if new.is_heading then
    new.done := false;
    new.assignee_id := null;
    new.plan_date := null;
    new.proof_kind := null;
  end if;
  if new.proof_value is not null then
    new.proof_value := nullif(left(btrim(new.proof_value), 2000), '');
  end if;
  if new.proof_value is null then
    new.proof_at := null;
    new.proof_by := null;
  elsif tg_op = 'INSERT' then
    new.proof_at := coalesce(new.proof_at, now());
    new.proof_by := coalesce(new.proof_by, auth.uid());
  elsif new.proof_value is distinct from old.proof_value then
    new.proof_at := now();
    new.proof_by := coalesce(auth.uid(), new.proof_by);
  end if;
  -- Wajib bukti: tidak bisa dicentang sebelum buktinya ada.
  if new.done and new.proof_kind is not null and new.proof_value is null
     and (tg_op = 'INSERT' or not old.done) then
    if tg_op = 'INSERT' then
      new.done := false; -- dari template / Tugas Rutin: mulai belum dicentang
    else
      raise exception 'Poin "%" wajib bukti (%). Isi buktinya dulu, lalu poin otomatis tercentang.', left(new.title, 60), new.proof_kind;
    end if;
  end if;
  if new.done and (tg_op = 'INSERT' or not old.done) then new.done_at := now(); end if;
  if not new.done then new.done_at := null; end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.workspace_members m where m.workspace_id = new.workspace_id and m.user_id = new.assignee_id) then
    raise exception 'Hanya bisa di-CC ke anggota tim';
  end if;
  -- Orang yang di-CC (bukan pengelola tugas) hanya boleh mencentang + mengisi bukti.
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.ws_can_edit_task(old.task_id)
     and (new.title <> old.title or new.assignee_id is distinct from old.assignee_id or new.plan_date is distinct from old.plan_date
          or new.task_id <> old.task_id or new.sort <> old.sort or new.is_heading <> old.is_heading
          or new.proof_kind is distinct from old.proof_kind) then
    raise exception 'Anda hanya bisa mencentang langkah ini';
  end if;
  return new;
end $$;
drop trigger if exists ws_items_guard_trg on public.ws_task_items;
create trigger ws_items_guard_trg before insert or update on public.ws_task_items for each row execute function public.ws_items_guard();

grant select, insert, update, delete on public.ws_task_items to authenticated;
grant all on public.ws_task_items to service_role;

notify pgrst, 'reload schema';
