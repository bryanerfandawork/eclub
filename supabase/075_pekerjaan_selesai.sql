-- EClub tahap 75: TOMBOL "PEKERJAAN SELESAI" + PAKET LENGKAP UNTUK ACC ATASAN.
--   1. Checklist dicentang semua TIDAK lagi otomatis selesai. Yang mengerjakan menekan "Pekerjaan Selesai",
--      lalu mengisi catatan pengerjaan, bukti, dan uang masuk/keluar dalam satu isian. Baru masuk ACC / selesai.
--   2. Atasan melihat paket lengkap (checklist, bukti per poin, catatan, uang) dan boleh MENGUBAH catatan,
--      link bukti, serta catatan uang sebelum menyetujui. ACC beberapa tugas sekaligus dikerjakan aplikasi.
--   3. ACC per tugas: mencentang "Perlu ACC atasan" di satu tugas / tugas rutin otomatis menyalakan
--      ACC mode "Pilih per tugas" bila aktivitasnya belum memakai ACC (pemilik harus Plus).
-- Butuh SQL 065, 066, 068, 070. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- 1. Matikan "otomatis selesai saat semua poin dicentang" (SQL 065/068).
drop trigger if exists ws_items_autodone_trg on public.ws_task_items;

-- 2. Jejak perubahan oleh atasan.
alter table public.ws_tasks add column if not exists acc_edited_by uuid references auth.users (id) on delete set null;
alter table public.ws_tasks add column if not exists acc_edited_at timestamptz;

-- 3. Centang "Perlu ACC atasan" di tugas / tugas rutin → aktivitas otomatis ke mode "Pilih per tugas".
create or replace function public.ws_need_acc_autoset() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.need_approval and (tg_op = 'INSERT' or not old.need_approval) then
    update public.workspaces w set approval = 'some'
      where w.id = new.workspace_id and w.approval = 'off' and public.ws_approval_allowed(w.owner_id);
  end if;
  return new;
end $$;
drop trigger if exists ws_tasks_need_acc_trg on public.ws_tasks;
create trigger ws_tasks_need_acc_trg after insert or update of need_approval on public.ws_tasks for each row execute function public.ws_need_acc_autoset();
drop trigger if exists ws_repeats_need_acc_trg on public.ws_repeats;
create trigger ws_repeats_need_acc_trg after insert or update of need_approval on public.ws_repeats for each row execute function public.ws_need_acc_autoset();

-- 4. Atasan yang sedang meng-ACC boleh menambah / menghapus catatan uang tugas itu.
create or replace function public.ws_fin_can_record(p_task uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_tasks t
    where t.id = p_task
      and (public.ws_is_manager(t.workspace_id)
        or ((t.assignee_id = auth.uid() or auth.uid() = any (coalesce(t.helpers, '{}'::uuid[]))) and public.ws_is_member(t.workspace_id))
        or (t.status = 'review' and public.ws_can_acc(t.id, auth.uid())))
  );
$$;

create or replace function public.ws_task_fin_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.ws_task_fin where id = p_id;
  if not found then return; end if;
  if not (r.created_by = auth.uid() or public.ws_is_manager(r.workspace_id)
          or (r.book_id is not null and coalesce(public.fin_book_role(r.book_id), '') in ('owner', 'manager'))
          or (r.task_id is not null and exists (select 1 from public.ws_tasks t where t.id = r.task_id and t.status = 'review') and public.ws_can_acc(r.task_id, auth.uid()))) then
    raise exception 'Tidak bisa menghapus catatan ini';
  end if;
  if r.tx_id is not null then delete from public.fin_transactions where id = r.tx_id; end if;
  delete from public.ws_task_fin where id = p_id;
  if r.task_id is not null and not exists (select 1 from public.ws_task_fin where task_id = r.task_id) then
    update public.ws_tasks set fin_state = null where id = r.task_id;
  end if;
end $$;

-- 5. Atasan mengubah catatan pengerjaan / link bukti sebelum ACC.
create or replace function public.ws_acc_edit(p_task uuid, p_note text, p_link text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.ws_tasks where id = p_task and status = 'review') then
    raise exception 'Tugas ini sudah tidak menunggu ACC';
  end if;
  if not public.ws_can_acc(p_task, auth.uid()) then raise exception 'Anda bukan atasan untuk tugas ini'; end if;
  perform set_config('eclub.ws_bypass', '1', true);
  update public.ws_tasks set
    proof_note = nullif(left(btrim(coalesce(p_note, '')), 2000), ''),
    proof_link = nullif(left(btrim(coalesce(p_link, '')), 500), ''),
    acc_edited_by = auth.uid(), acc_edited_at = now()
  where id = p_task;
  perform set_config('eclub.ws_bypass', '', true);
end $$;

-- 6. Daftar "Perlu ACC" (versi 068 + catatan uang + jawaban uang + diubah atasan).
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
      'fin_state', t.fin_state,
      'money_on', exists (select 1 from public.ws_fin_links l where l.workspace_id = w.id and l.ask <> 'off'),
      'money', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'kind', f.kind, 'amount', f.amount, 'note', f.note, 'pocket', f.pocket_name) order by f.created_at), '[]'::jsonb)
                  from public.ws_task_fin f where f.task_id = t.id),
      'edited', t.acc_edited_at is not null,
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

-- 7. Hak akses eksplisit (Grant API access mati)
revoke execute on function public.ws_need_acc_autoset, public.ws_acc_edit from public, anon;
grant execute on function public.ws_acc_edit(uuid, text, text), public.ws_acc_queue(), public.ws_fin_can_record(uuid), public.ws_task_fin_delete(uuid) to authenticated;
grant select, insert, update, delete on public.ws_tasks to authenticated;
grant all on public.ws_tasks to service_role;

notify pgrst, 'reload schema';
