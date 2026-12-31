-- 164: Bukti tugas disimpan 30 hari (dulu 7 hari) setelah tugasnya diarsip (Ridha, 31 Des 2026).
-- Nota keuangan tetap 6 bulan. File yang sudah terhapus tidak bisa kembali.
-- Aman dijalankan ulang.

create or replace function public.proof_files_refresh() returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Bukti di poin checklist
  update public.proof_files p
     set task_id = t.id, workspace_id = t.workspace_id, kind = 'tugas', linked_at = now()
    from public.ws_task_items i join public.ws_tasks t on t.id = i.task_id
   where i.proof_value = p.url and p.deleted_at is null and p.task_id is null;
  -- Bukti tugas (Pekerjaan Selesai)
  update public.proof_files p
     set task_id = t.id, workspace_id = t.workspace_id, kind = 'tugas', linked_at = now()
    from public.ws_tasks t
   where t.proof_link = p.url and p.deleted_at is null and p.task_id is null;
  -- Bukti / nota keuangan
  update public.proof_files p
     set tx_id = x.id, kind = 'keuangan', linked_at = now()
    from public.fin_transactions x
   where x.proof_url = p.url and p.deleted_at is null and p.tx_id is null and p.task_id is null;

  -- Tugas diarsip (atau aktivitasnya diarsip): hapus 30 hari kemudian.
  update public.proof_files p
     set delete_after = coalesce(t.archived_at, now()) + interval '30 days', reminded_at = null, reminded2_at = null
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
   where p.task_id = t.id and p.deleted_at is null and p.delete_after is null
     and (t.archived_at is not null or w.archived);
  -- Tugas dikembalikan ke aktif: batal dihapus.
  update public.proof_files p
     set delete_after = null, reminded_at = null, reminded2_at = null
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
   where p.task_id = t.id and p.deleted_at is null and p.delete_after is not null
     and t.archived_at is null and not w.archived;
  -- Keuangan: 6 bulan setelah dicatat.
  update public.proof_files p
     set delete_after = greatest(x.created_at, p.created_at) + interval '6 months'
    from public.fin_transactions x
   where p.tx_id = x.id and p.deleted_at is null and p.delete_after is null;
  -- File yang tidak pernah dipakai (upload batal): 30 hari.
  update public.proof_files p
     set delete_after = p.created_at + interval '30 days'
   where p.deleted_at is null and p.delete_after is null and p.task_id is null and p.tx_id is null
     and p.created_at < now() - interval '3 days';
end $$;
revoke all on function public.proof_files_refresh() from public, anon, authenticated;
grant execute on function public.proof_files_refresh() to service_role;

-- Bukti yang sudah terlanjur dijadwalkan 7 hari: mundurkan jadi 30 hari, pengingat diulang.
update public.proof_files p
   set delete_after = t.archived_at + interval '30 days', reminded_at = null, reminded2_at = null
  from public.ws_tasks t
 where p.task_id = t.id and p.deleted_at is null and t.archived_at is not null
   and p.delete_after = t.archived_at + interval '7 days';
-- Aktivitasnya yang diarsip (tugasnya tidak): jadwal lama paling jauh 7 hari lagi, tambah 23 hari.
update public.proof_files p
   set delete_after = p.delete_after + interval '23 days', reminded_at = null, reminded2_at = null
  from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
 where p.task_id = t.id and p.deleted_at is null and t.archived_at is null and w.archived
   and p.delete_after > now() and p.delete_after <= now() + interval '7 days';

select count(*) as bukti_tugas_menunggu_dihapus, min(delete_after) as paling_cepat_dihapus
  from public.proof_files where kind = 'tugas' and deleted_at is null and delete_after is not null;
