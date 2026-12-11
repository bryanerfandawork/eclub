-- EClub tahap 68: BUKTI WAJIB PER POIN CHECKLIST.
--   1. Tiap poin checklist bisa diberi "wajib bukti" dengan jenis:
--      foto, video, dokumen (diupload ke Google Drive member / tempel link), link, catatan, angka, lokasi (check-in GPS).
--   2. Poin wajib bukti TIDAK bisa dicentang sebelum buktinya diisi (dijaga database, juga lewat WhatsApp).
--   3. Di template & Tugas Rutin ditulis sebagai teks: "Foto etalase (bukti: foto)". Otomatis jadi poin wajib bukti.
--   4. Kalau aktivitas "wajib bukti" dan sudah ada bukti per poin, tugas boleh otomatis selesai tanpa bukti tambahan.
--   5. Daftar "Perlu ACC" ikut membawa bukti per poin.
-- Butuh SQL 026, 028, 065, 066. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- 1. Kolom baru
alter table public.ws_task_items add column if not exists proof_kind text;
alter table public.ws_task_items drop constraint if exists ws_task_items_proof_kind_check;
alter table public.ws_task_items add constraint ws_task_items_proof_kind_check
  check (proof_kind is null or proof_kind in ('foto', 'video', 'dokumen', 'link', 'catatan', 'angka', 'lokasi'));
alter table public.ws_task_items add column if not exists proof_value text;
alter table public.ws_task_items add column if not exists proof_at timestamptz;
alter table public.ws_task_items add column if not exists proof_by uuid references auth.users (id) on delete set null;

-- 2. Penjaga poin checklist (versi 065 + bukti per poin)
create or replace function public.ws_items_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_m text[];
begin
  -- "Foto etalase (bukti: foto)" → poin "Foto etalase" wajib bukti foto (dipakai template & Tugas Rutin).
  v_m := regexp_match(new.title, '\s*\(\s*bukti\s*:\s*(foto|video|dokumen|file|link|catatan|teks|angka|lokasi)\s*\)\s*$', 'i');
  if v_m is not null then
    new.proof_kind := case lower(v_m[1]) when 'file' then 'dokumen' when 'teks' then 'catatan' else lower(v_m[1]) end;
    new.title := left(btrim(regexp_replace(new.title, '\s*\(\s*bukti\s*:[^)]*\)\s*$', '', 'i')), 160);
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

-- 3. Semua poin dicentang → tugas otomatis selesai. Bukti per poin dihitung sebagai bukti tugas.
create or replace function public.ws_items_autodone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  if not new.done or old.done or new.is_heading then return new; end if;
  if exists (select 1 from public.ws_task_items i where i.task_id = new.task_id and not i.done and not i.is_heading) then
    return new;
  end if;
  select t.status, t.proof_link, t.proof_note, coalesce(w.require_proof, false) as need_proof into v
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
    where t.id = new.task_id;
  if not found or v.status <> 'open' then return new; end if;
  if v.need_proof and v.proof_link is null and v.proof_note is null
     and not exists (select 1 from public.ws_task_items i where i.task_id = new.task_id and i.proof_value is not null) then
    return new;
  end if;
  perform set_config('eclub.ws_bypass', '1', true);
  update public.ws_tasks set status = 'done' where id = new.task_id and status = 'open';
  perform set_config('eclub.ws_bypass', '', true);
  return new;
end $$;
drop trigger if exists ws_items_autodone_trg on public.ws_task_items;
create trigger ws_items_autodone_trg after update of done on public.ws_task_items for each row execute function public.ws_items_autodone();

-- 4. Daftar "Perlu ACC" (versi 066 + bukti per poin).
create or replace function public.ws_acc_queue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'review_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'ws', w.id, 'ws_name', w.name, 'title', t.title, 'review_at', t.review_at,
      'who', coalesce(nullif(p.full_name, ''), 'Anggota'),
      'proof_link', t.proof_link, 'proof_note', t.proof_note, 'review_count', t.review_count,
      'items_done', (select count(*) from public.ws_task_items i where i.task_id = t.id and i.done and not i.is_heading),
      'items_total', (select count(*) from public.ws_task_items i where i.task_id = t.id and not i.is_heading),
      'item_proofs', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'kind', i.proof_kind, 'value', i.proof_value) order by i.sort, i.created_at), '[]'::jsonb)
                        from public.ws_task_items i where i.task_id = t.id and i.proof_value is not null),
      'member', public.ws_is_member(w.id)
    ) as x
    from public.ws_tasks t
    join public.workspaces w on w.id = t.workspace_id
    left join public.profiles p on p.id = coalesce(t.assignee_id, t.submitted_by)
    where t.status = 'review' and not t.archived and not w.archived
      and (public.ws_is_member(w.id)
           or exists (select 1 from public.ws_links l where l.child_id = w.id and l.status = 'active' and public.ws_is_leader(l.parent_id)))
      and public.ws_can_acc(t.id, auth.uid())
    limit 50
  ) q;
$$;

-- 5. Hak akses eksplisit (Grant API access mati)
grant select, insert, update, delete on public.ws_task_items to authenticated;
grant all on public.ws_task_items to service_role;
grant execute on function public.ws_acc_queue() to authenticated;

notify pgrst, 'reload schema';
