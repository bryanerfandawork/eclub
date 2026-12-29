-- 154: Sekali mulai untuk Aktivitas dan Kasir (Ridha, 29 Des 2026).
--   Laporan shift juga memuat tugas yang sudah dikirim dan masih menunggu ACC (dulu hanya yang sudah di-ACC).
--   Tugas masuk ke shift saat karyawan menyelesaikannya, bukan saat atasan menekan ACC, jadi tidak muncul dua kali.
-- Butuh SQL 135 + 137. Aman dijalankan ulang. Tidak mengubah data.
create or replace function public.shift_stats_raw(p_shift uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare x public.shop_shifts; v_end timestamptz; v_cash bigint; v_in bigint; v_out bigint; v_drop bigint;
begin
  select * into x from public.shop_shifts where id = p_shift;
  v_end := coalesce(x.ended_at, now());
  select coalesce(sum(amount) filter (where method_kind = 'cash'), 0) into v_cash from public.shop_payments where shift_id = x.id;
  select coalesce(sum(amount) filter (where kind = 'in'), 0), coalesce(sum(amount) filter (where kind = 'out'), 0), coalesce(sum(amount) filter (where kind = 'drop'), 0) into v_in, v_out, v_drop from public.shop_shift_cash where shift_id = x.id;
  return jsonb_build_object(
    'orders', (select count(*) from public.shop_orders o where o.shift_id = x.id and o.status = 'done'),
    'sales', (select coalesce(sum(o.total), 0) from public.shop_orders o where o.shift_id = x.id and o.status = 'done'),
    'methods', coalesce((select jsonb_agg(jsonb_build_object('name', m.method_name, 'kind', m.method_kind, 'amount', m.amt, 'n', m.n) order by m.amt desc) from (select method_name, method_kind, sum(amount) as amt, count(*) as n from public.shop_payments where shift_id = x.id group by 1, 2) m), '[]'::jsonb),
    'unpaid', (select coalesce(sum(d.amount - d.paid), 0) from public.fin_book_debts d join public.shop_orders o on o.id = d.order_id where o.shift_id = x.id and o.status = 'done'),
    'cash', v_cash, 'cash_in', v_in, 'cash_out', v_out, 'cash_drop', v_drop,
    'expected', case when x.opening_cash is null then null else x.opening_cash + v_cash + v_in - v_out - v_drop end,
    'stock_buy', (select count(*) from public.shop_stock_moves m where m.shift_id = x.id and m.kind = 'buy'),
    'stock_fix', (select count(*) from public.shop_stock_moves m where m.shift_id = x.id and m.kind = 'adjust'),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'ws', t.workspace_id, 'title', t.title, 'wait', t.wait) order by t.at) from (
      select k.id, k.workspace_id, k.title, k.status = 'review' as wait, coalesce(k.review_at, k.done_at) as at from public.ws_tasks k
      where x.user_id is not null and (k.assignee_id = x.user_id or k.submitted_by = x.user_id) and k.status in ('review', 'done')
        and coalesce(k.review_at, k.done_at) between x.started_at and v_end
        and k.workspace_id in (select public.shop_ws_ids(x.shop_id)) order by 5 limit 50) t), '[]'::jsonb));
end $$;
revoke execute on function public.shift_stats_raw(uuid) from public, anon, authenticated;
