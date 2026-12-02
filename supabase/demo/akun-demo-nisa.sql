-- =====================================================================
-- AKUN DEMO "NISA" untuk promosi (eclubteam001@gmail.com)
-- =====================================================================
-- Cara pakai:
--   1. Daftar dulu seperti member biasa di https://www.eclub.co.id/daftar
--      memakai email eclubteam001@gmail.com (password minimal 6 karakter),
--      lalu klik link verifikasi di email.
--   2. Salin SELURUH isi file ini ke Supabase > SQL Editor, lalu tekan Run.
--   3. Masuk ke EClub dengan akun itu. Semua fitur sudah berisi data contoh.
--
-- Aman dijalankan berulang kali: data demo lama dihapus lalu dibuat ulang
-- (tanggal mengikuti hari ini, jadi bisa dijalankan lagi untuk "menyegarkan").
-- Tidak menyimpan password apa pun.
--
-- Yang dibuat:
--   - Profil Nisa Rahmawati (Sleman, staf admin keuangan + usaha kue "Dapur Nisa"), member Plus 1 tahun.
--   - 3 akun pendamping yang TIDAK bisa login (tanpa password):
--     Fajar (suami), Rina (karyawan Dapur Nisa), Dewi (teman pengajian).
--     Dipakai untuk fitur bersama: Aktivitas, buku keuangan bersama, Acara, affiliate.
--     Email mereka berakhiran @demo.eclub.co.id dan tidak menerima email/WA.
--   - 3 pesanan contoh (provider = 'demo'): Plus tahunan Nisa, Plus Dewi, Plus Rina.
--     Ikut terhitung di Admin > Pesanan. Hapus dengan bagian PEMBERSIHAN di paling bawah.
-- =====================================================================

-- Tanggal & jam WIB -> timestamptz
create or replace function pg_temp.wib(p_day date, p_time text default '09:00') returns timestamptz
language sql immutable as $$ select (p_day + p_time::time) at time zone 'Asia/Jakarta' $$;

-- Satu transaksi keuangan. Dompet mengikuti kantong. p_user = pencatat.
create or replace function pg_temp.tx(p_user uuid, p_kind text, p_pocket uuid, p_to uuid, p_cat text, p_amount bigint, p_note text, p_day date, p_time text default '12:00')
returns uuid language plpgsql as $$
declare v_id uuid; v_w text; v_tw text; v_prev text := current_setting('request.jwt.claim.sub', true);
begin
  select wallet into v_w from public.fin_pockets where id = p_pocket;
  if p_to is not null then select wallet into v_tw from public.fin_pockets where id = p_to; end if;
  perform set_config('request.jwt.claim.sub', '', true);
  insert into public.fin_transactions (user_id, kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note, tx_date, created_at)
  values (p_user, p_kind, v_w, case when p_kind = 'transfer' then v_tw end, p_pocket, case when p_kind = 'transfer' then p_to end,
          p_cat, p_amount, p_note, p_day, pg_temp.wib(p_day, p_time))
  returning id into v_id;
  perform set_config('request.jwt.claim.sub', coalesce(v_prev, ''), true);
  return v_id;
end $$;

do $$
declare
  v_email text := 'eclubteam001@gmail.com';
  v_uid uuid;
  t date := (now() at time zone 'Asia/Jakarta')::date;  -- hari ini (WIB)
  v_code text;
  -- teman
  u_fajar uuid; u_rina uuid; u_dewi uuid;
  -- mimpi
  d_umrah uuid; d_toko uuid; d_rumah uuid; d_darurat uuid; d_laptop uuid;
  -- kantong pribadi
  p_tunai uuid; p_bca uuid; p_bsi uuid; p_gopay uuid;
  -- buku
  b_usaha uuid; b_kel uuid; b_kas uuid;
  p_kasusaha uuid; p_briusaha uuid; p_kaskel uuid; p_kaspengajian uuid;
  -- aktivitas
  w_dapur uuid; w_dinas uuid; w_pkk uuid; w_ngaji uuid; w_kel uuid;
  s1 uuid; s2 uuid; s3 uuid;
  k uuid; k2 uuid; v_tx uuid; v_o uuid; v_a uuid;
  w1 uuid; w2 uuid;
  h1 uuid; h2 uuid; h3 uuid; h4 uuid;
  i int; dd date; n int; amt bigint; r float;
  v_tbl record;
  v_sunday date;
  v_ym text := to_char(t, 'YYYY-MM');
begin
  perform setseed(0.2911);
  select id into v_uid from auth.users where lower(email) = v_email;
  if v_uid is null then
    raise exception 'Akun % belum ada. Daftar dulu di https://www.eclub.co.id/daftar dengan email itu, klik link verifikasi, lalu jalankan file ini lagi.', v_email;
  end if;
  perform set_config('request.jwt.claim.sub', '', true);

  -- -------------------------------------------------------------------
  -- 0. Bersihkan data demo lama
  -- -------------------------------------------------------------------
  delete from auth.users where email in ('fajar@demo.eclub.co.id', 'rina@demo.eclub.co.id', 'dewi@demo.eclub.co.id');
  delete from public.orders where user_id = v_uid and provider = 'demo';
  delete from public.workspaces where owner_id = v_uid;
  delete from public.fin_books where owner_id = v_uid;
  delete from public.agenda where owner_id = v_uid;
  for v_tbl in
    select c.table_name from information_schema.columns c join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'user_id' and tb.table_type = 'BASE TABLE'
      and c.table_name not in ('profiles', 'push_subscriptions', 'orders', 'notification_log', 'payment_events')
  loop
    execute format('delete from public.%I where user_id = $1', v_tbl.table_name) using v_uid;
  end loop;
  delete from public.referrals where referrer_id = v_uid;

  -- -------------------------------------------------------------------
  -- 1. Profil Nisa (member Plus tahunan)
  -- -------------------------------------------------------------------
  select ref_code into v_code from public.profiles where id = v_uid;
  if v_code is null then
    v_code := 'NISA' || (100 + floor(random() * 900))::int;
    while exists (select 1 from public.profiles where ref_code = v_code) loop
      v_code := 'NISA' || (100 + floor(random() * 900))::int;
    end loop;
  end if;
  update public.profiles set
    full_name = 'Nisa Rahmawati',
    username = case when exists (select 1 from public.profiles where lower(username) = 'nisa' and id <> v_uid) then username else 'nisa' end,
    segment = 'Karyawan',
    success_definition = 'Sukses bagi saya: keluarga tercukupi dan tenang, bisa memberangkatkan Ibu umrah, dan Dapur Nisa tumbuh jadi toko kue yang membuka lapangan kerja untuk ibu-ibu di sekitar rumah.',
    role = 'member',
    plan = 'plus',
    plan_expires_at = pg_temp.wib(t - 60 + 365, '10:15'),
    whatsapp = '6289623552030',
    wa_opt_in = false,
    wa_daily = false,
    birth_date = date '1997-04-14',
    province = '34',
    regency = '34.04',
    ref_code = v_code,
    signup_source = coalesce(signup_source, 'demo'),
    active_days = 92,
    active_day = t,
    last_seen_at = now(),
    created_at = pg_temp.wib(t - 95, '20:10'),
    trial_started_at = null,
    trial_ends_at = null
  where id = v_uid;

  -- -------------------------------------------------------------------
  -- 2. Akun pendamping (tidak bisa login)
  -- -------------------------------------------------------------------
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'fajar@demo.eclub.co.id', '', now(),
          '{"provider":"email","providers":["email"]}', '{"full_name":"Fajar Nugroho"}', pg_temp.wib(t - 80), now(), '', '', '', '')
  returning id into u_fajar;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'rina@demo.eclub.co.id', '', now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', 'Rina Wulandari', 'ref', v_code), pg_temp.wib(t - 70), now(), '', '', '', '')
  returning id into u_rina;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'dewi@demo.eclub.co.id', '', now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', 'Dewi Kusumawati', 'ref', v_code), pg_temp.wib(t - 50), now(), '', '', '', '')
  returning id into u_dewi;
  -- referral tercatat lewat trigger pendaftaran; pastikan tetap ada
  insert into public.referrals (user_id, referrer_id, created_at) values (u_rina, v_uid, pg_temp.wib(t - 70)), (u_dewi, v_uid, pg_temp.wib(t - 50))
    on conflict (user_id) do update set referrer_id = excluded.referrer_id, created_at = excluded.created_at;
  update public.profiles set email_opt_out = true, wa_opt_in = false, signup_source = 'demo', province = '34', regency = '34.04',
         birth_date = date '1994-08-02', created_at = pg_temp.wib(t - 80) where id = u_fajar;
  update public.profiles set email_opt_out = true, wa_opt_in = false, signup_source = 'demo', province = '34', regency = '34.04',
         birth_date = date '2001-01-19', created_at = pg_temp.wib(t - 70) where id = u_rina;
  update public.profiles set email_opt_out = true, wa_opt_in = false, signup_source = 'demo', province = '34', regency = '34.71',
         birth_date = date '1992-11-07', created_at = pg_temp.wib(t - 50) where id = u_dewi;

  -- -------------------------------------------------------------------
  -- 3. Langkah 1 · Mimpi + My Life
  -- -------------------------------------------------------------------
  insert into public.life_plans (user_id, core_values, vision, priorities, updated_at)
  values (v_uid, array['Iman', 'Keluarga', 'Kejujuran', 'Pertumbuhan', 'Kebermanfaatan'],
          '10 tahun lagi saya punya toko kue "Dapur Nisa" dengan 8 karyawan ibu-ibu sekitar rumah, rumah sendiri di Sleman, sudah umrah bersama Ibu, dan anak-anak sekolah dengan tenang tanpa utang konsumtif.',
          array['keluarga', 'keuangan', 'karier'], pg_temp.wib(t - 93, '21:00'));

  insert into public.dreams (id, user_id, title, category, why, target_amount, saved_amount, target_date, status, created_at) values
    (gen_random_uuid(), v_uid, 'Umrah bersama Ibu', 'Spiritual', 'Ibu sudah lama ingin ke Tanah Suci. Saya ingin membahagiakan beliau selagi masih sehat.', 70000000, 0, (date_trunc('month', t) + interval '22 months')::date, 'active', pg_temp.wib(t - 94, '20:30')),
    (gen_random_uuid(), v_uid, 'Buka toko kue Dapur Nisa', 'Bisnis', 'Supaya usaha kue tidak lagi dari dapur rumah, bisa terima pesanan besar, dan mengajak ibu-ibu sekitar bekerja.', 120000000, 0, (date_trunc('month', t) + interval '30 months')::date, 'active', pg_temp.wib(t - 94, '20:40')),
    (gen_random_uuid(), v_uid, 'DP rumah di Sleman', 'Keuangan', 'Ingin punya rumah sendiri dekat sekolah anak dan tidak lagi menumpang di rumah mertua.', 90000000, 0, (date_trunc('month', t) + interval '42 months')::date, 'active', pg_temp.wib(t - 94, '20:50')),
    (gen_random_uuid(), v_uid, 'Dana darurat', 'Dana darurat', 'Jaring pengaman 6 bulan pengeluaran supaya tenang kalau ada musibah.', 30000000, 0, (date_trunc('month', t) + interval '8 months')::date, 'active', pg_temp.wib(t - 90, '21:00')),
    (gen_random_uuid(), v_uid, 'Laptop untuk usaha', 'Bisnis', 'Untuk desain katalog, mencatat pesanan, dan belajar online.', 8500000, 8500000, t - 40, 'achieved', pg_temp.wib(t - 94, '21:05'));
  select id into d_umrah from public.dreams where user_id = v_uid and title = 'Umrah bersama Ibu';
  select id into d_toko from public.dreams where user_id = v_uid and title = 'Buka toko kue Dapur Nisa';
  select id into d_rumah from public.dreams where user_id = v_uid and title = 'DP rumah di Sleman';
  select id into d_darurat from public.dreams where user_id = v_uid and title = 'Dana darurat';
  select id into d_laptop from public.dreams where user_id = v_uid and title = 'Laptop untuk usaha';

  insert into public.dream_actions (dream_id, user_id, title, done, created_at) values
    (d_umrah, v_uid, 'Cari info biaya umrah 2 orang di 3 travel resmi', true, pg_temp.wib(t - 90)),
    (d_umrah, v_uid, 'Buka tabungan khusus umrah di BSI', true, pg_temp.wib(t - 88)),
    (d_umrah, v_uid, 'Sisihkan Rp750.000 setiap gajian', false, pg_temp.wib(t - 88)),
    (d_toko, v_uid, 'Survei 3 lokasi ruko dekat pasar', false, pg_temp.wib(t - 60)),
    (d_toko, v_uid, 'Urus NIB & PIRT Dapur Nisa', true, pg_temp.wib(t - 70)),
    (d_toko, v_uid, 'Kumpulkan 50 pelanggan tetap', false, pg_temp.wib(t - 70)),
    (d_rumah, v_uid, 'Simulasi KPR di 2 bank', false, pg_temp.wib(t - 30)),
    (d_laptop, v_uid, 'Bandingkan 3 laptop di bawah Rp9 juta', true, pg_temp.wib(t - 80));

  -- -------------------------------------------------------------------
  -- 4. Langkah 2 & 3 · Cek Posisi, Tes Gaya Diri, 8 Wheel, Wheel of Life
  -- -------------------------------------------------------------------
  insert into public.assessment_results (user_id, assessment_key, answers, scores, created_at) values
    (v_uid, 'cek-posisi', $j${"s1":5,"s2":4,"s3":4,"situasi":"systemation","tantangan":"systemation","p1":4,"a1":4,"y1":3,"t1":3,"i1":2}$j$,
      $j${"placement":"systemation","spark":4.3}$j$, pg_temp.wib(t - 95, '20:20')),
    (v_uid, 'disc', $j${"most":[0,0,2,0,3,1,1,1,3,3,1,3,2,2,0,0,1,0,0,3,0,0,0,3],"least":[3,2,0,2,1,0,2,3,2,1,3,2,3,0,2,3,0,2,1,1,2,2,2,0]}$j$,
      $j${"adapted":{"counts":{"D":0,"I":8,"S":12,"C":4},"values":{"D":3,"I":88,"S":97,"C":54},"code":"HSHIHCLD","type":"Supporter #35","primary":"S"},"natural":{"counts":{"D":13,"I":0,"S":0,"C":7},"values":{"D":15,"I":100,"S":100,"C":47},"code":"HIHSLCLD","type":"Relater #16","primary":"I"}}$j$,
      pg_temp.wib(t - 92, '21:15')),
    (v_uid, '8-wheel-entrepreneur', $j${"visi1":4,"mindset1":4,"tangguh1":4,"peluang1":3,"pasar1":4,"uang1":3,"sistem1":3,"jejaring1":3,"visi2":5,"mindset2":3,"tangguh2":4,"peluang2":4,"pasar2":3,"uang2":3,"sistem2":4,"jejaring2":2,"visi3":5,"mindset3":4,"tangguh3":3,"peluang3":4,"pasar3":2,"uang3":2,"sistem3":2,"jejaring3":3,"visi4":2,"mindset4":2,"tangguh4":4,"peluang4":3,"pasar4":4,"uang4":3,"sistem4":3,"jejaring4":3,"visi5":5,"mindset5":3,"tangguh5":4,"peluang5":4,"pasar5":3,"uang5":3,"sistem5":4,"jejaring5":2}$j$,
      $j${"visi":9,"mindset":6.5,"tangguh":7,"peluang":6.5,"pasar":6.5,"uang":4.5,"sistem":6.5,"jejaring":4}$j$, pg_temp.wib(t - 45, '20:45')),
    (v_uid, 'rekap_ack', '{}', '{}', pg_temp.wib(t - 89, '21:40')),
    (v_uid, 'ritme_ack', '{}', '{}', pg_temp.wib(t - 89, '21:45'));
  insert into public.wheel_assessments (user_id, scores, note, created_at) values
    (v_uid, '{"karier":7,"keuangan":5,"kesehatan":6,"keluarga":9,"relasi":7,"diri":6,"spiritual":8,"rekreasi":5}', 'Keuangan & waktu istirahat masih perlu dirapikan.', pg_temp.wib(t - 93, '21:30'));

  -- -------------------------------------------------------------------
  -- 5. Kantong pribadi + buku keuangan bersama
  -- -------------------------------------------------------------------
  insert into public.fin_pockets (user_id, wallet, name, type, provider, created_at) values (v_uid, 'personal', 'Dompet', 'cash', null, pg_temp.wib(t - 92)) returning id into p_tunai;
  insert into public.fin_pockets (user_id, wallet, name, type, provider, created_at) values (v_uid, 'personal', 'BCA Gaji', 'bank', 'bca', pg_temp.wib(t - 92)) returning id into p_bca;
  insert into public.fin_pockets (user_id, wallet, name, type, provider, created_at) values (v_uid, 'personal', 'BSI Tabungan Mimpi', 'bank', 'bsi', pg_temp.wib(t - 92)) returning id into p_bsi;
  insert into public.fin_pockets (user_id, wallet, name, type, provider, created_at) values (v_uid, 'personal', 'GoPay', 'ewallet', 'gopay', pg_temp.wib(t - 92)) returning id into p_gopay;

  -- Buku usaha Dapur Nisa (Rina sebagai Pencatat)
  insert into public.fin_books (owner_id, kind, name, created_at) values (v_uid, 'business', 'Dapur Nisa', pg_temp.wib(t - 92)) returning id into b_usaha;
  insert into public.fin_book_members (book_id, user_id, role, status, joined_at, created_at) values
    (b_usaha, v_uid, 'owner', 'active', pg_temp.wib(t - 92), pg_temp.wib(t - 92)),
    (b_usaha, u_rina, 'recorder', 'active', pg_temp.wib(t - 68), pg_temp.wib(t - 69));
  insert into public.fin_pockets (book_id, wallet, name, type, created_at) values (b_usaha, 'business', 'Kas usaha', 'cash', pg_temp.wib(t - 92)) returning id into p_kasusaha;
  insert into public.fin_pockets (book_id, wallet, name, type, provider, created_at) values (b_usaha, 'business', 'BRI Dapur Nisa', 'bank', 'bri', pg_temp.wib(t - 92)) returning id into p_briusaha;

  -- Buku keluarga bersama suami (Fajar sebagai Pengelola)
  insert into public.fin_books (owner_id, kind, name, created_at) values (v_uid, 'family', 'Keluarga Nisa & Fajar', pg_temp.wib(t - 80)) returning id into b_kel;
  insert into public.fin_book_members (book_id, user_id, role, status, joined_at, created_at) values
    (b_kel, v_uid, 'owner', 'active', pg_temp.wib(t - 80), pg_temp.wib(t - 80)),
    (b_kel, u_fajar, 'manager', 'active', pg_temp.wib(t - 79), pg_temp.wib(t - 80));
  insert into public.fin_pockets (book_id, wallet, name, type, created_at) values (b_kel, 'personal', 'Kas keluarga', 'cash', pg_temp.wib(t - 80)) returning id into p_kaskel;

  -- Kas bersama pengajian (uang titipan, tidak dihitung kekayaan pribadi)
  insert into public.fin_books (owner_id, kind, name, created_at) values (v_uid, 'fund', 'Kas Pengajian Al-Ikhlas', pg_temp.wib(t - 60)) returning id into b_kas;
  insert into public.fin_book_members (book_id, user_id, role, status, joined_at, created_at) values
    (b_kas, v_uid, 'owner', 'active', pg_temp.wib(t - 60), pg_temp.wib(t - 60)),
    (b_kas, u_dewi, 'recorder', 'active', pg_temp.wib(t - 49), pg_temp.wib(t - 50));
  insert into public.fin_pockets (book_id, wallet, name, type, created_at) values (b_kas, 'personal', 'Uang kas', 'cash', pg_temp.wib(t - 60)) returning id into p_kaspengajian;

  -- Saldo awal
  perform pg_temp.tx(v_uid, 'in', p_tunai, null, 'saldo_awal', 650000, 'Saldo awal', t - 92, '20:00');
  perform pg_temp.tx(v_uid, 'in', p_bca, null, 'saldo_awal', 8500000, 'Saldo awal', t - 92, '20:01');
  v_tx := pg_temp.tx(v_uid, 'in', p_bsi, null, 'saldo_awal', 16000000, 'Saldo awal', t - 92, '20:02');
  insert into public.fin_dream_funds (user_id, dream_id, pocket_id, amount, kind, tx_id, created_at) values
    (v_uid, d_darurat, p_bsi, 7000000, 'save', null, pg_temp.wib(t - 90, '21:00')),
    (v_uid, d_umrah, p_bsi, 5000000, 'save', null, pg_temp.wib(t - 90, '21:01')),
    (v_uid, d_rumah, p_bsi, 2000000, 'save', null, pg_temp.wib(t - 90, '21:02'));
  perform pg_temp.tx(v_uid, 'in', p_gopay, null, 'saldo_awal', 185000, 'Saldo awal', t - 92, '20:03');
  perform pg_temp.tx(v_uid, 'in', p_kasusaha, null, 'saldo_awal', 1200000, 'Saldo awal', t - 92, '20:05');
  perform pg_temp.tx(v_uid, 'in', p_briusaha, null, 'saldo_awal', 5000000, 'Saldo awal', t - 92, '20:06');
  insert into public.fin_dream_funds (user_id, dream_id, pocket_id, amount, kind, created_at) values (v_uid, d_toko, p_briusaha, 2500000, 'save', pg_temp.wib(t - 90, '21:05'));
  perform pg_temp.tx(v_uid, 'in', p_kaskel, null, 'saldo_awal', 500000, 'Saldo awal', t - 80, '19:00');
  perform pg_temp.tx(v_uid, 'in', p_kaspengajian, null, 'saldo_awal', 1350000, 'Saldo kas dari bendahara lama', t - 60, '19:30');

  -- Transaksi rutin per hari (≈ 3 bulan)
  for i in 0..91 loop
    dd := t - 91 + i;
    exit when dd > t;
    r := random();
    -- makan & jajan harian
    if dd < t or random() < 0.5 then
      perform pg_temp.tx(v_uid, 'out', case when random() < 0.8 then p_tunai else p_gopay end, null, 'makan',
        (15 + floor(random() * 50))::bigint * 1000, (array['Makan siang kantor', 'Sarapan nasi kucing', 'Jajan Alya', 'Kopi & gorengan', 'Makan siang', 'Bakso depan kantor'])[1 + floor(random() * 6)::int], dd, '12:15');
    end if;
    -- belanja dapur 2x seminggu
    if extract(dow from dd) in (0, 3) then
      perform pg_temp.tx(v_uid, 'out', p_tunai, null, 'belanja', (85 + floor(random() * 120))::bigint * 1000, 'Belanja sayur & lauk di pasar', dd, '07:10');
    end if;
    -- bensin seminggu sekali
    if extract(dow from dd) = 1 then
      perform pg_temp.tx(v_uid, 'out', p_gopay, null, 'transport', 50000, 'Bensin Vario', dd, '06:45');
    end if;
    -- tarik tunai tiap Sabtu
    if extract(dow from dd) = 6 then
      perform pg_temp.tx(v_uid, 'transfer', p_bca, p_tunai, 'pindah', 550000, 'Tarik tunai ATM', dd, '09:00');
    end if;
    -- isi GoPay tiap 2 minggu
    if extract(dow from dd) = 2 then
      perform pg_temp.tx(v_uid, 'transfer', p_bca, p_gopay, 'pindah', 150000, 'Top up GoPay', dd, '19:20');
    end if;
    -- gajian tanggal 25
    if extract(day from dd) = 25 then
      perform pg_temp.tx(v_uid, 'in', p_bca, null, 'gaji', 4800000, 'Gaji CV Sumber Rejeki', dd, '10:00');
      v_tx := pg_temp.tx(v_uid, 'transfer', p_bca, p_bsi, 'pindah', 1500000, 'Tabung untuk mimpi', dd, '10:30');
      insert into public.fin_dream_funds (user_id, dream_id, pocket_id, amount, kind, tx_id, created_at) values
        (v_uid, d_umrah, p_bsi, 750000, 'save', v_tx, pg_temp.wib(dd, '10:31')),
        (v_uid, d_darurat, p_bsi, 500000, 'save', v_tx, pg_temp.wib(dd, '10:31')),
        (v_uid, d_rumah, p_bsi, 250000, 'save', v_tx, pg_temp.wib(dd, '10:31'));
      perform pg_temp.tx(v_uid, 'out', p_bca, null, 'sedekah', 300000, 'Infaq & sedekah bulanan', dd, '10:40');
      perform pg_temp.tx(v_uid, 'transfer', p_bca, p_kaskel, 'pindah', 1000000, 'Setor belanja bulanan keluarga', dd, '11:00');
    end if;
    -- tagihan awal bulan
    if extract(day from dd) = 3 then
      perform pg_temp.tx(v_uid, 'out', p_bca, null, 'tagihan', (310 + floor(random() * 60))::bigint * 1000, 'Token listrik & PDAM', dd, '19:00');
      perform pg_temp.tx(v_uid, 'out', p_bca, null, 'pulsa', 150000, 'Paket internet rumah', dd, '19:05');
      perform pg_temp.tx(v_uid, 'out', p_gopay, null, 'langganan', 54990, 'Langganan aplikasi desain Canva', dd, '19:10');
    end if;
    if extract(day from dd) = 10 then
      perform pg_temp.tx(v_uid, 'out', p_bca, null, 'utang_bayar', 780000, 'Cicilan motor Adira', dd, '08:30');
    end if;
    if extract(day from dd) = 7 then
      perform pg_temp.tx(v_uid, 'out', p_bca, null, 'pendidikan', 250000, 'SPP TK Alya', dd, '08:00');
    end if;
    if extract(day from dd) = 18 and dd < t then
      perform pg_temp.tx(v_uid, 'out', p_gopay, null, 'hiburan', 120000, 'Nonton & makan bareng keluarga', dd, '19:30');
    end if;
    if extract(day from dd) = 21 and dd < t then
      perform pg_temp.tx(v_uid, 'out', p_tunai, null, 'hadiah', 100000, 'Kondangan teman kantor', dd, '11:00');
    end if;

    -- Usaha Dapur Nisa: penjualan & belanja bahan
    if extract(dow from dd) in (2, 4, 6) and dd < t then
      perform pg_temp.tx(case when random() < 0.5 then v_uid else u_rina end, 'in', case when random() < 0.55 then p_kasusaha else p_briusaha end, null, 'penjualan',
        (180 + floor(random() * 520))::bigint * 1000,
        (array['Pesanan nastar 4 toples', 'Kastengel & putri salju', 'Frozen risoles 50 pcs', 'Pesanan dimsum arisan', 'Brownies sekat 3 loyang', 'Snack box pengajian'])[1 + floor(random() * 6)::int], dd, '16:00');
    end if;
    if extract(dow from dd) = 1 and dd < t then
      perform pg_temp.tx(case when random() < 0.5 then v_uid else u_rina end, 'out', p_kasusaha, null, 'bahan', (350 + floor(random() * 300))::bigint * 1000, 'Belanja tepung, mentega, telur', dd, '08:00');
    end if;
    if extract(dow from dd) = 4 and extract(day from dd) <= 7 and dd < t then
      perform pg_temp.tx(v_uid, 'out', p_briusaha, null, 'kemasan', 275000, 'Toples & stiker label', dd, '10:00');
      perform pg_temp.tx(v_uid, 'out', p_briusaha, null, 'marketing', 150000, 'Iklan Instagram 7 hari', dd, '21:00');
    end if;
    if extract(day from dd) = 28 and dd < t then
      perform pg_temp.tx(v_uid, 'out', p_briusaha, null, 'gaji_karyawan', 900000, 'Upah Rina bulan ini', dd, '17:00');
      perform pg_temp.tx(v_uid, 'transfer', p_briusaha, p_bca, 'gaji_diri', 1500000, 'Gaji diri sendiri dari Dapur Nisa', dd, '17:10');
    end if;

    -- Keluarga: Fajar ikut mencatat
    if extract(day from dd) = 26 and dd >= t - 79 and dd < t then
      perform pg_temp.tx(u_fajar, 'in', p_kaskel, null, 'gaji', 1500000, 'Setoran Mas Fajar', dd, '18:00');
    end if;
    if extract(dow from dd) = 0 and dd >= t - 79 and dd < t then
      perform pg_temp.tx(case when random() < 0.5 then u_fajar else v_uid end, 'out', p_kaskel, null, 'belanja', (380 + floor(random() * 250))::bigint * 1000, 'Belanja bulanan swalayan', dd, '10:00');
    end if;
    if extract(day from dd) = 15 and dd >= t - 79 and dd < t then
      perform pg_temp.tx(u_fajar, 'out', p_kaskel, null, 'anak', 320000, 'Susu & popok Alya', dd, '19:00');
    end if;

    -- Kas pengajian
    if extract(dow from dd) = 5 and dd >= t - 59 and dd < t then
      perform pg_temp.tx(case when random() < 0.5 then u_dewi else v_uid end, 'in', p_kaspengajian, null, 'donasi', (150 + floor(random() * 200))::bigint * 1000, 'Infaq kajian Jumat', dd, '17:30');
      perform pg_temp.tx(u_dewi, 'out', p_kaspengajian, null, 'konsumsi_kas', (90 + floor(random() * 60))::bigint * 1000, 'Snack & teh kajian', dd, '15:00');
    end if;
  end loop;
  perform pg_temp.tx(v_uid, 'out', p_kaspengajian, null, 'salur', 600000, 'Santunan 6 anak yatim', t - 20, '16:00');
  perform pg_temp.tx(v_uid, 'in', p_kaspengajian, null, 'iuran', 400000, 'Iuran bulanan 20 anggota', t - 25, '16:30');

  -- Talangan: oven usaha dibayar pakai uang pribadi, sebagian sudah dikembalikan
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  perform public.fin_advance_pay(p_personal => p_bca, p_pocket => p_kasusaha, p_amount => 3200000::bigint, p_category => 'peralatan',
                                 p_note => 'Oven listrik 60 liter', p_date => t - 40, p_source => 'manual');
  v_tx := public.fin_advance_repay(p_book => b_usaha, p_from => p_briusaha, p_to => p_bca, p_amount => 1000000::bigint);
  perform set_config('request.jwt.claim.sub', '', true);
  update public.fin_transactions set tx_date = t - 10, created_at = pg_temp.wib(t - 10, '20:00') where id = v_tx;
  update public.fin_advances set created_at = pg_temp.wib(t - 10, '20:00') where tx_id = v_tx;
  update public.fin_transactions set created_at = pg_temp.wib(t - 40, '14:00') where book_id = b_usaha and tx_date = t - 40 and category in ('talangan', 'peralatan');
  update public.fin_advances set created_at = pg_temp.wib(t - 40, '14:00') where book_id = b_usaha and kind = 'lend';

  -- -------------------------------------------------------------------
  -- 6. Tagihan, piutang, aset & investasi (Kekayaan bersih)
  -- -------------------------------------------------------------------
  insert into public.fin_assets (user_id, side, kind, name, cost, value, party_type, party_name, principal, installment, tenor, paid_count, due_day, start_date, value_at, created_at)
  values (v_uid, 'debt', 'loan', 'Cicilan motor Vario', 0, 7020000, 'leasing', 'Adira Finance', 18720000, 780000, 24, 15, 10,
          (date_trunc('month', t) - interval '15 months')::date + 9, now(), pg_temp.wib(t - 90, '21:10'))
  returning id into v_a;
  insert into public.fin_asset_events (user_id, asset_id, kind, amount, created_at) values (v_uid, v_a, 'open', 7800000 + 780000 * 2, pg_temp.wib(t - 90, '21:10'));
  insert into public.fin_asset_events (user_id, asset_id, kind, amount, tx_id, created_at)
    select v_uid, v_a, 'pay', amount, id, created_at from public.fin_transactions where user_id = v_uid and note = 'Cicilan motor Adira';
  update public.fin_assets set value = greatest(0, 18720000 - 780000 * (13 + (select count(*) from public.fin_transactions where user_id = v_uid and note = 'Cicilan motor Adira'))),
         paid_count = 13 + (select count(*) from public.fin_transactions where user_id = v_uid and note = 'Cicilan motor Adira') where id = v_a;

  insert into public.fin_assets (user_id, side, kind, name, cost, value, party_type, party_name, principal, installment, tenor, paid_count, due_day, start_date, value_at, created_at)
  values (v_uid, 'debt', 'credit', 'PayLater mixer roti', 0, 450000, 'paylater', 'Shopee PayLater', 450000, 150000, 3, 0, 5, t - 20, now(), pg_temp.wib(t - 20, '21:00'))
  returning id into v_a;
  insert into public.fin_asset_events (user_id, asset_id, kind, amount, created_at) values (v_uid, v_a, 'open', 450000, pg_temp.wib(t - 20, '21:00'));

  insert into public.fin_assets (user_id, side, kind, name, cost, value, party_type, party_name, principal, maturity_date, start_date, value_at, created_at)
  values (v_uid, 'asset', 'receivable', 'Pinjaman Dimas (sepupu)', 0, 1500000, 'keluarga', 'Dimas', 2000000, t + 20, t - 50, now(), pg_temp.wib(t - 50, '20:00'))
  returning id into v_a;
  v_tx := pg_temp.tx(v_uid, 'out', p_bca, null, 'piutang_beri', 2000000, 'Pinjaman Dimas (sepupu)', t - 50, '20:00');
  insert into public.fin_asset_events (user_id, asset_id, kind, amount, tx_id, created_at) values (v_uid, v_a, 'lend', 2000000, v_tx, pg_temp.wib(t - 50, '20:00'));
  v_tx := pg_temp.tx(v_uid, 'in', p_bca, null, 'piutang_terima', 500000, 'Pinjaman Dimas (sepupu)', t - 15, '19:00');
  insert into public.fin_asset_events (user_id, asset_id, kind, amount, tx_id, created_at) values (v_uid, v_a, 'collect', 500000, v_tx, pg_temp.wib(t - 15, '19:00'));

  insert into public.fin_assets (user_id, side, kind, name, quantity, unit, ticker, cost, value, rate, maturity_date, value_at, created_at) values
    (v_uid, 'asset', 'gold', 'Emas Antam', 10, 'gram', null, 12400000, 15300000, null, null, now(), pg_temp.wib(t - 91, '21:00')),
    (v_uid, 'asset', 'deposit', 'Deposito BSI 6 bulan', null, null, null, 10000000, 10000000, 4.25, t + 45, now(), pg_temp.wib(t - 91, '21:02')),
    (v_uid, 'asset', 'fund', 'Reksa dana pasar uang', 2481.37, 'unit', null, 3500000, 3640000, null, null, now(), pg_temp.wib(t - 91, '21:04')),
    (v_uid, 'asset', 'stock', 'BBRI', 200, 'lembar', 'BBRI', 900000, 860000, null, null, now(), pg_temp.wib(t - 70, '20:00')),
    (v_uid, 'asset', 'vehicle', 'Honda Vario 125 (2023)', null, null, null, 0, 16500000, null, null, now(), pg_temp.wib(t - 91, '21:06'));
  insert into public.fin_asset_events (user_id, asset_id, kind, amount, quantity, created_at)
    select v_uid, id, 'open', value, quantity, created_at from public.fin_assets where user_id = v_uid and side = 'asset' and kind <> 'receivable';

  -- -------------------------------------------------------------------
  -- 7. Aktivitas: Perusahaan, 2 Project, Pengajian, Keluarga
  -- -------------------------------------------------------------------
  insert into public.workspaces (owner_id, name, kind, description, dream_id, created_at)
  values (v_uid, 'Dapur Nisa', 'company', 'Usaha kue kering, frozen food & snack box rumahan di Sleman.', d_toko, pg_temp.wib(t - 85, '20:00'))
  returning id into w_dapur;
  insert into public.workspaces (owner_id, name, kind, description, end_date, created_at)
  values (v_uid, 'Katering Rapat Dinas Koperasi', 'project', 'Snack box & makan siang 150 porsi untuk rapat koordinasi UMKM.', t + 10, pg_temp.wib(t - 14, '19:00'))
  returning id into w_dinas;
  insert into public.workspaces (owner_id, name, kind, description, end_date, created_at)
  values (v_uid, 'Snack Box Arisan PKK RW 07', 'project', '100 snack box untuk arisan akbar PKK RW 07.', t - 31, pg_temp.wib(t - 45, '19:00'))
  returning id into w_pkk;
  insert into public.workspaces (owner_id, name, kind, description, icon, act_type, kind_label, level_label, created_at)
  values (v_uid, 'Pengajian Ibu-ibu Al-Ikhlas', 'activity', 'Kajian rutin Jumat sore, santunan, dan kas infaq.', '🕌', 'pengajian', 'Pengajian', 'Agenda', pg_temp.wib(t - 60, '19:00'))
  returning id into w_ngaji;
  insert into public.workspaces (owner_id, name, kind, description, icon, act_type, kind_label, level_label, created_at)
  values (v_uid, 'Keluarga Kecil Kami', 'activity', 'Urusan rumah, sekolah Alya, dan rencana keluarga.', '🏡', 'keluarga', 'Keluarga', 'Urusan', pg_temp.wib(t - 78, '21:00'))
  returning id into w_kel;
  update public.workspaces set invite_code = coalesce(invite_code, substr(md5(id::text), 1, 8)) where owner_id = v_uid and invite_code is null;

  insert into public.workspace_members (workspace_id, user_id, role, status, invited_by, joined_at, created_at) values
    (w_dapur, v_uid, 'owner', 'active', null, pg_temp.wib(t - 85), pg_temp.wib(t - 85)),
    (w_dapur, u_rina, 'member', 'active', v_uid, pg_temp.wib(t - 68), pg_temp.wib(t - 69)),
    (w_dinas, v_uid, 'owner', 'active', null, pg_temp.wib(t - 14), pg_temp.wib(t - 14)),
    (w_dinas, u_rina, 'member', 'active', v_uid, pg_temp.wib(t - 14), pg_temp.wib(t - 14)),
    (w_dinas, u_fajar, 'member', 'active', v_uid, pg_temp.wib(t - 13), pg_temp.wib(t - 14)),
    (w_pkk, v_uid, 'owner', 'active', null, pg_temp.wib(t - 45), pg_temp.wib(t - 45)),
    (w_pkk, u_rina, 'member', 'active', v_uid, pg_temp.wib(t - 45), pg_temp.wib(t - 45)),
    (w_ngaji, v_uid, 'owner', 'active', null, pg_temp.wib(t - 60), pg_temp.wib(t - 60)),
    (w_ngaji, u_dewi, 'admin', 'active', v_uid, pg_temp.wib(t - 49), pg_temp.wib(t - 50)),
    (w_kel, v_uid, 'owner', 'active', null, pg_temp.wib(t - 78), pg_temp.wib(t - 78)),
    (w_kel, u_fajar, 'member', 'active', v_uid, pg_temp.wib(t - 78), pg_temp.wib(t - 78));

  update public.fin_books set workspace_id = w_dapur where id = b_usaha;
  update public.fin_books set workspace_id = w_ngaji where id = b_kas;
  update public.fin_books set workspace_id = w_kel where id = b_kel;

  -- Dapur Nisa: area kerja, target, tugas
  insert into public.ws_sections (workspace_id, name, sort) values (w_dapur, 'Produksi', 0) returning id into s1;
  insert into public.ws_sections (workspace_id, name, sort) values (w_dapur, 'Pemasaran', 1) returning id into s2;
  insert into public.ws_sections (workspace_id, name, sort) values (w_dapur, 'Keuangan & stok', 2) returning id into s3;
  insert into public.ws_goals (workspace_id, title, target_value, current_value, unit, due_date, status, created_by, section_id, created_at)
  values (w_dapur, 'Omzet bulan ini Rp12 juta', 12000000, 5350000, 'Rp', (date_trunc('month', t) + interval '1 month - 1 day')::date, 'active', v_uid, s2, pg_temp.wib(t - 1)),
         (w_dapur, '50 pelanggan tetap', 50, 37, 'pelanggan', t + 60, 'active', v_uid, s2, pg_temp.wib(t - 60));

  insert into public.ws_tasks (workspace_id, title, description, assignee_id, created_by, plan_date, due_date, status, section_id, important, repeat, created_at)
  values (w_dapur, 'Posting promo di Instagram & status WA', 'Foto produk terbaru + testimoni pelanggan. Pakai template Canva.', u_rina, v_uid, t, t, 'open', s2, false, 'weekly', pg_temp.wib(t - 7))
  returning id into k;
  insert into public.ws_tasks (workspace_id, title, description, assignee_id, helpers, created_by, plan_date, due_date, status, section_id, important, created_at)
  values (w_dapur, 'Produksi 40 toples nastar pesanan Bu Lurah', 'Dikirim Sabtu pagi. Toples 500 gr, pita emas.', u_rina, array[v_uid], v_uid, t, t + 2, 'open', s1, true, pg_temp.wib(t - 3))
  returning id into k2;
  insert into public.ws_task_items (task_id, workspace_id, title, done, sort, assignee_id, plan_date) values
    (k2, w_dapur, 'Belanja mentega & selai nanas', true, 0, null, null),
    (k2, w_dapur, 'Panggang 3 batch (pagi)', false, 1, null, null),
    (k2, w_dapur, 'Packing & tempel label', false, 2, v_uid, t + 1),
    (k2, w_dapur, 'Konfirmasi jam kirim ke Bu Lurah', false, 3, v_uid, t);
  insert into public.ws_comments (task_id, workspace_id, user_id, body, created_at) values
    (k2, w_dapur, u_rina, 'Mentega sudah dibeli 4 kg ya Mbak. Selai nanas tinggal 1 toples, besok saya beli lagi.', pg_temp.wib(t - 1, '15:20')),
    (k2, w_dapur, v_uid, '@rina siap, makasih. Batch pertama mulai jam 7 pagi ya biar sempat dingin sebelum packing.', pg_temp.wib(t - 1, '19:05'));
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, important, created_at)
  values (w_dapur, 'Stok opname bahan kering akhir bulan', v_uid, v_uid, t - 3, t - 2, 'open', s3, false, pg_temp.wib(t - 6));
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, done_at, proof_link, proof_note, created_at)
  values (w_dapur, 'Foto katalog produk Natal & Tahun Baru', u_rina, v_uid, t - 6, t - 5, 'done', s2, pg_temp.wib(t - 5, '16:00'),
          'https://drive.google.com/drive/folders/katalog-dapur-nisa', '12 foto produk sudah diedit, siap dipakai untuk katalog & IG.', pg_temp.wib(t - 9)),
         (w_dapur, 'Hitung ulang HPP nastar setelah harga mentega naik', v_uid, v_uid, t - 8, t - 7, 'done', s3, pg_temp.wib(t - 7, '21:00'), null, null, pg_temp.wib(t - 10)),
         (w_dapur, 'Daftar ke GrabFood & GoFood', v_uid, v_uid, t - 20, t - 14, 'done', s2, pg_temp.wib(t - 15, '13:00'), null, null, pg_temp.wib(t - 25));
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, created_at)
  values (w_dapur, 'Uji resep kue kering matcha untuk varian baru', v_uid, v_uid, t + 4, t + 7, 'open', s1, pg_temp.wib(t - 2));
  insert into public.ws_messages (workspace_id, user_id, body, created_at) values
    (w_dapur, v_uid, 'Bismillah, bulan ini target omzet Rp12 juta. Fokus pesanan hampers Natal & Tahun Baru ya.', pg_temp.wib(t - 1, '07:30')),
    (w_dapur, u_rina, 'Siap Mbak! Sudah ada 3 pesanan hampers masuk lewat WA, nanti saya catat di buku usaha.', pg_temp.wib(t - 1, '08:10')),
    (w_dapur, v_uid, 'Mantap 👍 Jangan lupa minta DP 50% ya.', pg_temp.wib(t - 1, '08:15'));

  -- Project Dinas Koperasi (berjalan, DP sudah masuk)
  insert into public.ws_sections (workspace_id, name, sort) values (w_dinas, 'Persiapan', 0) returning id into s1;
  insert into public.ws_sections (workspace_id, name, sort) values (w_dinas, 'Produksi', 1) returning id into s2;
  insert into public.ws_sections (workspace_id, name, sort) values (w_dinas, 'Pengiriman', 2) returning id into s3;
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, done_at, created_at) values
    (w_dinas, 'Kirim penawaran & menu ke Ibu Wulan', v_uid, v_uid, t - 14, t - 13, 'done', s1, pg_temp.wib(t - 13, '10:00'), pg_temp.wib(t - 14)),
    (w_dinas, 'Tes rasa menu bersama panitia', v_uid, v_uid, t - 9, t - 8, 'done', s1, pg_temp.wib(t - 8, '14:00'), pg_temp.wib(t - 12));
  insert into public.ws_tasks (workspace_id, title, description, assignee_id, helpers, created_by, plan_date, due_date, status, section_id, important, created_at)
  values (w_dinas, 'Belanja bahan 150 porsi', 'Ayam 15 kg, beras 20 kg, sayur, buah potong, air mineral.', v_uid, array[u_fajar], v_uid, t + 1, t + 8, 'open', s2, true, pg_temp.wib(t - 5))
  returning id into k;
  insert into public.ws_task_items (task_id, workspace_id, title, done, sort) values
    (k, w_dinas, 'Pesan ayam ke Pak Darto', true, 0), (k, w_dinas, 'Beli kotak nasi & sendok', false, 1), (k, w_dinas, 'Ambil pesanan buah di pasar Colombo', false, 2);
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, created_at) values
    (w_dinas, 'Masak & packing 150 snack box', u_rina, v_uid, t + 9, t + 9, 'open', s2, pg_temp.wib(t - 5)),
    (w_dinas, 'Antar ke kantor Dinas jam 11.00', u_fajar, v_uid, t + 10, t + 10, 'open', s3, pg_temp.wib(t - 5)),
    (w_dinas, 'Kirim invoice pelunasan', v_uid, v_uid, t + 10, t + 11, 'open', s3, pg_temp.wib(t - 5));
  insert into public.ws_messages (workspace_id, user_id, body, created_at) values
    (w_dinas, v_uid, 'Menu final: nasi ayam bakar, sayur, kerupuk, buah, air mineral. Snack: risoles, lemper, kue lumpur.', pg_temp.wib(t - 8, '15:00')),
    (w_dinas, u_fajar, 'Mobil Avanza sudah saya pinjam dari Pakdhe untuk hari H.', pg_temp.wib(t - 4, '20:00'));
  insert into public.ws_deals (workspace_id, client_type, client_name, pic_name, value, pay_due, created_at)
  values (w_dinas, 'instansi', 'Dinas Koperasi & UKM', 'Ibu Wulan', 7500000, t + 14, pg_temp.wib(t - 14));
  v_tx := pg_temp.tx(v_uid, 'in', p_briusaha, null, 'jasa', 3750000, 'Pembayaran project: Katering Rapat Dinas Koperasi (DP 50%)', t - 12, '11:00');
  insert into public.ws_deal_payments (workspace_id, amount, paid_on, pocket_id, tx_id, note, created_at) values (w_dinas, 3750000, t - 12, p_briusaha, v_tx, 'DP 50%', pg_temp.wib(t - 12, '11:00'));
  v_tx := pg_temp.tx(v_uid, 'out', p_briusaha, null, 'bahan', 650000, 'Katering Rapat Dinas Koperasi: Bahan tes rasa', t - 9, '09:00');
  insert into public.ws_deal_costs (workspace_id, label, amount, category, tx_id, created_at) values (w_dinas, 'Bahan tes rasa', 650000, 'bahan', v_tx, pg_temp.wib(t - 9));
  v_tx := pg_temp.tx(v_uid, 'out', p_briusaha, null, 'kemasan', 420000, 'Katering Rapat Dinas Koperasi: Kotak nasi & snack box', t - 3, '13:00');
  insert into public.ws_deal_costs (workspace_id, label, amount, category, tx_id, created_at) values (w_dinas, 'Kotak nasi & snack box', 420000, 'kemasan', v_tx, pg_temp.wib(t - 3));
  insert into public.ws_deal_costs (workspace_id, label, amount, category, created_at) values (w_dinas, 'Perkiraan bahan utama 150 porsi', 2100000, 'bahan', pg_temp.wib(t - 3));

  -- Project PKK (selesai & lunas, laba sudah disisihkan ke mimpi)
  insert into public.ws_sections (workspace_id, name, sort) values (w_pkk, 'Persiapan', 0) returning id into s1;
  insert into public.ws_sections (workspace_id, name, sort) values (w_pkk, 'Hari H', 1) returning id into s2;
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, done_at, created_at) values
    (w_pkk, 'Belanja bahan 100 snack box', v_uid, v_uid, t - 35, t - 34, 'done', s1, pg_temp.wib(t - 34, '10:00'), pg_temp.wib(t - 44)),
    (w_pkk, 'Produksi kue & packing', u_rina, v_uid, t - 33, t - 32, 'done', s2, pg_temp.wib(t - 32, '05:30'), pg_temp.wib(t - 44)),
    (w_pkk, 'Antar ke balai RW 07', v_uid, v_uid, t - 32, t - 32, 'done', s2, pg_temp.wib(t - 32, '08:00'), pg_temp.wib(t - 44));
  insert into public.ws_deals (workspace_id, client_type, client_name, pic_name, value, pay_due, work_done_at, closed_at, dreams_saved_at, created_at)
  values (w_pkk, 'client', 'PKK RW 07 Condongcatur', 'Bu Sri', 3000000, t - 30, pg_temp.wib(t - 32, '12:00'), pg_temp.wib(t - 30, '19:00'), pg_temp.wib(t - 30, '19:10'), pg_temp.wib(t - 45));
  v_tx := pg_temp.tx(v_uid, 'in', p_briusaha, null, 'jasa', 3000000, 'Pembayaran project: Snack Box Arisan PKK RW 07', t - 31, '15:00');
  insert into public.ws_deal_payments (workspace_id, amount, paid_on, pocket_id, tx_id, note, created_at) values (w_pkk, 3000000, t - 31, p_briusaha, v_tx, 'Lunas', pg_temp.wib(t - 31, '15:00'));
  v_tx := pg_temp.tx(v_uid, 'out', p_kasusaha, null, 'bahan', 1200000, 'Snack Box Arisan PKK RW 07: Bahan & kemasan', t - 34, '10:00');
  insert into public.ws_deal_costs (workspace_id, label, amount, category, tx_id, created_at) values (w_pkk, 'Bahan & kemasan', 1200000, 'bahan', v_tx, pg_temp.wib(t - 34));
  insert into public.ws_deal_dreams (workspace_id, dream_id, amount) values (w_pkk, d_toko, 1200000), (w_pkk, d_umrah, 600000);
  insert into public.fin_dream_funds (user_id, dream_id, pocket_id, amount, kind, created_at) values
    (v_uid, d_toko, p_briusaha, 1200000, 'save', pg_temp.wib(t - 30, '19:10')),
    (v_uid, d_umrah, p_briusaha, 600000, 'save', pg_temp.wib(t - 30, '19:10'));

  -- Pengajian
  insert into public.ws_sections (workspace_id, name, sort) values (w_ngaji, 'Kajian rutin', 0) returning id into s1;
  insert into public.ws_sections (workspace_id, name, sort) values (w_ngaji, 'Konsumsi & tempat', 1) returning id into s2;
  insert into public.ws_sections (workspace_id, name, sort) values (w_ngaji, 'Kas & infaq', 2) returning id into s3;
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, repeat, created_at)
  values (w_ngaji, 'Siapkan konsumsi kajian Jumat', u_dewi, v_uid, t + ((5 - extract(dow from t)::int + 7) % 7), t + ((5 - extract(dow from t)::int + 7) % 7), 'open', s2, 'weekly', pg_temp.wib(t - 6));
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, important, created_at)
  values (w_ngaji, 'Hubungi ustazah pengisi kajian bulan depan', v_uid, v_uid, t, t + 5, 'open', s1, true, pg_temp.wib(t - 4)),
         (w_ngaji, 'Rekap infaq & laporan kas bulanan', u_dewi, v_uid, t + 3, t + 5, 'open', s3, false, pg_temp.wib(t - 2));
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, done_at, created_at)
  values (w_ngaji, 'Salurkan santunan 6 anak yatim', v_uid, v_uid, t - 20, t - 20, 'done', s3, pg_temp.wib(t - 20, '16:30'), pg_temp.wib(t - 27));
  insert into public.ws_messages (workspace_id, user_id, body, created_at) values
    (w_ngaji, u_dewi, 'Ibu-ibu, Jumat ini kajian di rumah Bu Haji Siti ya. Tema: rezeki yang berkah.', pg_temp.wib(t - 2, '08:00')),
    (w_ngaji, v_uid, 'Siap Bu Dewi. Konsumsi dari Dapur Nisa, kas sudah saya catat di Kas Pengajian.', pg_temp.wib(t - 2, '09:30'));

  -- Keluarga
  insert into public.ws_sections (workspace_id, name, sort) values (w_kel, 'Rumah', 0) returning id into s1;
  insert into public.ws_sections (workspace_id, name, sort) values (w_kel, 'Sekolah Alya', 1) returning id into s2;
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, repeat, created_at)
  values (w_kel, 'Bayar SPP TK Alya', v_uid, v_uid, (date_trunc('month', t) + interval '1 month')::date + 6, (date_trunc('month', t) + interval '1 month')::date + 6, 'open', s2, 'monthly', pg_temp.wib(t - 30));
  insert into public.ws_tasks (workspace_id, title, assignee_id, created_by, plan_date, due_date, status, section_id, created_at) values
    (w_kel, 'Servis rutin motor Vario', u_fajar, v_uid, t + 3, t + 6, 'open', s1, pg_temp.wib(t - 3)),
    (w_kel, 'Beli seragam olahraga Alya', v_uid, v_uid, t - 1, t + 1, 'open', s2, pg_temp.wib(t - 2));

  -- -------------------------------------------------------------------
  -- 8. Langkah 2 & 3 · Kondisi, Potensi, Rencana income
  -- -------------------------------------------------------------------
  insert into public.income_profiles (user_id, interests, hobbies, talents, passions, sources, expenses, plans, situation, swot, assets, updated_at)
  values (v_uid,
    array['Kuliner', 'Bisnis & jualan', 'Keuangan & investasi'],
    array['Memasak', 'Membaca', 'Foto & video'],
    array['Teliti & rapi', 'Menganalisis angka', 'Empati & mendengar'],
    array['Keluarga & rasa aman', 'Makanan enak', 'Membantu orang berkembang'],
    jsonb_build_array(
      jsonb_build_object('kind', 'active', 'name', 'Staf admin keuangan CV Sumber Rejeki', 'amount', 4800000, 'role', 'Karyawan'),
      jsonb_build_object('kind', 'massive', 'name', 'Dapur Nisa: kue kering & frozen food', 'amount', 2500000, 'role', 'Usaha sampingan / side hustle',
                         'irregular', true, 'months', jsonb_build_array(1900000, 2600000, 3000000), 'monthsAt', v_ym, 'ws', w_dapur)),
    $j$[{"name":"Makan & minum","amount":1800000},{"name":"Transportasi","amount":250000},{"name":"Listrik & air","amount":350000},{"name":"Pulsa & internet","amount":200000},{"name":"Cicilan motor","amount":780000},{"name":"Pendidikan","amount":250000},{"name":"Kesehatan","amount":150000},{"name":"Sedekah / zakat","amount":300000},{"name":"Hiburan","amount":200000}]$j$::jsonb,
    $j$[{"name":"Hampers kue kering Natal, Imlek & Lebaran","target":1500000},{"name":"Katering snack box kantor & instansi","target":2000000}]$j$::jsonb,
    jsonb_build_object('role', 'Karyawan', 'detail', 'Staf admin keuangan CV Sumber Rejeki; Dapur Nisa: kue kering & frozen food'),
    $j${"s":["Teliti","Jujur & dipercaya","Disiplin waktu","Mudah bergaul"],"w":["Kurang percaya diri","Waktu terbatas","Perfeksionis"],"o":["Media sosial & marketplace","Komunitas / organisasi","Kenalan yang punya usaha"],"t":["Persaingan ketat","Harga bahan naik"]}$j$::jsonb,
    $j${"capital":["Tabungan","Dana darurat","Emas","Penghasilan rutin"],"social":["Keluarga besar","Komunitas / organisasi","Pelanggan setia"],"human":["Pengalaman kerja","Keahlian memasak","Pendidikan formal"],"physical":["Peralatan dapur","Kendaraan","HP yang memadai"]}$j$::jsonb,
    pg_temp.wib(t - 5, '21:00'));

  -- Kalkulator HPP (Target harian)
  insert into public.fin_products (user_id, name, data, hpp, price, created_at) values
    (v_uid, 'Nastar premium 500 gr', $j${"lines":[{"name":"Tepung terigu protein rendah","cost":18000},{"name":"Mentega Wijsman","cost":145000},{"name":"Selai nanas homemade","cost":60000},{"name":"Telur & gula halus","cost":32000},{"name":"Toples + pita + label","cost":120000}],"yield":10,"perUnit":0,"overhead":10,"margin":45}$j$::jsonb, 41500, 85000, pg_temp.wib(t - 7)),
    (v_uid, 'Risoles ragout frozen isi 10', $j${"lines":[{"name":"Kulit risoles","cost":30000},{"name":"Isian ragout ayam","cost":65000},{"name":"Tepung roti & telur","cost":20000},{"name":"Plastik vakum & stiker","cost":15000}],"yield":5,"perUnit":0,"overhead":10,"margin":40}$j$::jsonb, 28600, 45000, pg_temp.wib(t - 30));

  -- -------------------------------------------------------------------
  -- 9. Langkah 4 & 5 · Pekerjaan, kebiasaan, Laporan Harian, syukur, Rapor Mingguan
  -- -------------------------------------------------------------------
  insert into public.works (user_id, name, dream_id, created_at) values (v_uid, 'Admin keuangan di kantor', d_rumah, pg_temp.wib(t - 88)) returning id into w1;
  insert into public.works (user_id, name, dream_id, created_at) values (v_uid, 'Produksi & jualan Dapur Nisa', d_toko, pg_temp.wib(t - 88)) returning id into w2;
  insert into public.habits (user_id, name, emoji, dream_id, created_at) values (v_uid, 'Sholat dhuha', '🕌', d_umrah, pg_temp.wib(t - 88)) returning id into h1;
  insert into public.habits (user_id, name, emoji, dream_id, created_at) values (v_uid, 'Catat keuangan sebelum tidur', '📝', d_darurat, pg_temp.wib(t - 88)) returning id into h2;
  insert into public.habits (user_id, name, emoji, dream_id, created_at) values (v_uid, 'Posting 1 konten jualan', '📸', d_toko, pg_temp.wib(t - 80)) returning id into h3;
  insert into public.habits (user_id, name, emoji, dream_id, created_at) values (v_uid, 'Baca buku 10 halaman', '📖', null, pg_temp.wib(t - 75)) returning id into h4;
  for i in 1..60 loop
    dd := t - i;
    if random() < 0.88 then insert into public.habit_logs (habit_id, user_id, log_date) values (h1, v_uid, dd); end if;
    if random() < 0.85 then insert into public.habit_logs (habit_id, user_id, log_date) values (h2, v_uid, dd); end if;
    if random() < 0.7 then insert into public.habit_logs (habit_id, user_id, log_date) values (h3, v_uid, dd); end if;
    if random() < 0.6 then insert into public.habit_logs (habit_id, user_id, log_date) values (h4, v_uid, dd); end if;
    if random() < 0.85 then insert into public.fin_checks (user_id, check_date, created_at) values (v_uid, dd, pg_temp.wib(dd, '21:30')); end if;
    if i <= 40 and random() < 0.8 then
      insert into public.gratitude_entries (user_id, entry_date, items, mood, created_at) values (v_uid, dd,
        array[(array['Alya sehat dan ceria', 'Pesanan nastar habis terjual', 'Bisa sholat dhuha tepat waktu', 'Mas Fajar bantu antar pesanan', 'Ibu menelepon, kabarnya baik'])[1 + floor(random() * 5)::int],
              (array['Pekerjaan kantor selesai lebih cepat', 'Dapat pelanggan baru dari Instagram', 'Tabungan umrah bertambah', 'Ilmu baru dari kajian Jumat', 'Rina makin cekatan di dapur'])[1 + floor(random() * 5)::int],
              (array['Cuaca cerah, jemuran kering', 'Makan malam bersama keluarga', 'Bisa istirahat cukup', 'Teman kantor traktir kopi', 'Rezeki tak terduga dari arisan'])[1 + floor(random() * 5)::int]],
        3 + floor(random() * 3)::int, pg_temp.wib(dd, '21:20'));
    end if;
  end loop;
  insert into public.habit_logs (habit_id, user_id, log_date) values (h1, v_uid, t), (h3, v_uid, t);

  -- Rencana harian 30 hari terakhir + hari ini
  for i in 1..30 loop
    dd := t - i;
    n := 2 + floor(random() * 3)::int;
    for k2_i in 1..n loop
      r := random();
      insert into public.daily_actions (user_id, title, action_date, done, dream_id, work_id, status, origin_date, followups, closed_at, created_at)
      values (v_uid,
        (array['Rekap laporan penjualan kantor', 'Balas chat pesanan pelanggan', 'Belanja bahan kue', 'Edit foto produk untuk IG', 'Setor tabungan umrah',
               'Kirim pesanan frozen food', 'Hitung stok toples & label', 'Follow up pelanggan lama', 'Jual 3 toples nastar', 'Belajar materi kelas EClub',
               'Siapkan materi rapat kantor', 'Antar Alya ke TK', 'Bikin konten testimoni pelanggan', 'Catat pengeluaran usaha'])[1 + floor(random() * 14)::int],
        dd, r < 0.82, case when r < 0.3 then d_toko when r < 0.4 then d_umrah else null end,
        case when r < 0.5 then w2 when r < 0.75 then w1 else null end,
        case when r < 0.82 then 'done' when r < 0.92 then 'closed' else 'open' end,
        case when r >= 0.92 then dd - 1 else null end,
        case when r >= 0.92 then 1 else 0 end,
        case when r >= 0.82 and r < 0.92 then pg_temp.wib(dd, '21:30') else null end,
        pg_temp.wib(dd, '06:30'));
    end loop;
  end loop;
  -- yang masih "open" di masa lalu dipindah ke hari ini (lanjut besok)
  update public.daily_actions set status = 'closed', closed_at = pg_temp.wib(action_date, '21:30') where user_id = v_uid and status = 'open' and action_date < t;
  insert into public.daily_actions (user_id, title, action_date, done, dream_id, work_id, status, origin_date, followups, created_at) values
    (v_uid, 'Sholat subuh & siapkan bekal Alya', t, true, null, null, 'done', null, 0, pg_temp.wib(t, '05:00')),
    (v_uid, 'Jual 3 toples nastar ke grup arisan', t, false, d_toko, w2, 'open', null, 0, pg_temp.wib(t, '05:10')),
    (v_uid, 'Rekap faktur pembelian kantor', t, false, null, w1, 'open', t - 1, 1, pg_temp.wib(t - 1, '06:30')),
    (v_uid, 'Setor Rp250.000 ke tabungan DP rumah', t, false, d_rumah, null, 'open', null, 0, pg_temp.wib(t, '05:15'));

  -- Rapor Mingguan 4 minggu terakhir
  v_sunday := t - extract(dow from t)::int;
  insert into public.assessment_results (user_id, assessment_key, answers, scores, created_at) values
    (v_uid, 'weekly_review', $j${"win":"Omzet Dapur Nisa minggu ini tembus Rp1,8 juta dan pesanan hampers mulai masuk.","fix":"Masih begadang packing, perlu mulai produksi lebih pagi.","focus":"Selesaikan pesanan Bu Lurah & siapkan belanja project Dinas Koperasi."}$j$::jsonb, '{"mood":5}', least(pg_temp.wib(v_sunday, '20:00'), now() - interval '1 hour')),
    (v_uid, 'weekly_review', $j${"win":"Tabungan umrah bertambah dan DP project Dinas Koperasi sudah masuk.","fix":"Lupa catat 2 transaksi GoPay.","focus":"Tes rasa menu untuk panitia Dinas."}$j$::jsonb, '{"mood":4}', pg_temp.wib(v_sunday - 7, '20:00')),
    (v_uid, 'weekly_review', $j${"win":"Laporan kantor selesai tepat waktu, 5 kebiasaan terjaga.","fix":"Jarang olahraga, badan gampang capek.","focus":"Foto katalog produk akhir tahun."}$j$::jsonb, '{"mood":4}', pg_temp.wib(v_sunday - 14, '20:00')),
    (v_uid, 'weekly_review', $j${"win":"Project PKK lunas, laba langsung disisihkan untuk toko kue & umrah.","fix":"Stok mentega sempat habis di tengah produksi.","focus":"Daftar GoFood & GrabFood."}$j$::jsonb, '{"mood":5}', pg_temp.wib(v_sunday - 21, '20:00'));

  -- -------------------------------------------------------------------
  -- 10. Acara (kalender) + undangan
  -- -------------------------------------------------------------------
  insert into public.calendar_links (user_id) values (v_uid) on conflict do nothing;
  insert into public.agenda (owner_id, title, description, location, starts_at, ends_at, all_day, workspace_id, dream_id, remind, source, created_at)
  values (v_uid, 'Belanja bahan katering Dinas Koperasi', 'Bawa daftar belanja & uang DP. Ketemu Mas Fajar di parkiran.', 'Pasar Colombo, Sleman',
          pg_temp.wib(t + 1, '07:00'), pg_temp.wib(t + 1, '09:30'), false, w_dinas, null, '{60}', 'manual', pg_temp.wib(t - 3))
  returning id into v_a;
  insert into public.agenda_guests (agenda_id, user_id, status) values (v_a, u_fajar, 'going'), (v_a, u_rina, 'maybe');
  insert into public.agenda (owner_id, title, description, location, starts_at, ends_at, all_day, workspace_id, remind, source, created_at)
  values (v_uid, 'Kajian rutin Jumat', 'Tema: rezeki yang berkah. Konsumsi dari Dapur Nisa.', 'Rumah Bu Haji Siti, Condongcatur',
          pg_temp.wib(t + ((5 - extract(dow from t)::int + 7) % 7), '15:30'), pg_temp.wib(t + ((5 - extract(dow from t)::int + 7) % 7), '17:00'), false, w_ngaji, '{60,1440}', 'manual', pg_temp.wib(t - 5))
  returning id into v_a;
  insert into public.agenda_guests (agenda_id, user_id, status) values (v_a, u_dewi, 'going');
  insert into public.agenda (owner_id, title, location, starts_at, ends_at, all_day, workspace_id, remind, source, created_at) values
    (v_uid, 'Antar 40 toples nastar ke Bu Lurah', 'Kantor Kalurahan Condongcatur', pg_temp.wib(t + 2, '09:00'), pg_temp.wib(t + 2, '10:00'), false, w_dapur, '{30}', 'manual', pg_temp.wib(t - 3)),
    (v_uid, 'Hari H katering Dinas Koperasi', 'Kantor Dinas Koperasi & UKM', pg_temp.wib(t + 10, '10:00'), pg_temp.wib(t + 10, '13:00'), false, w_dinas, '{1440,120}', 'manual', pg_temp.wib(t - 5)),
    (v_uid, 'Arisan keluarga besar', 'Rumah Ibu, Bantul', pg_temp.wib(t + 5, '00:00'), null, true, w_kel, '{1440}', 'manual', pg_temp.wib(t - 6)),
    (v_uid, 'Konsultasi KPR di BSI', 'BSI KCP Jakal', pg_temp.wib(t + 12, '13:00'), pg_temp.wib(t + 12, '14:00'), false, null, '{60}', 'manual', pg_temp.wib(t - 2)),
    (v_uid, 'Rapat evaluasi bulanan Dapur Nisa', 'Rumah', pg_temp.wib(t - 3, '19:30'), pg_temp.wib(t - 3, '20:30'), false, w_dapur, '{30}', 'manual', pg_temp.wib(t - 8));
  update public.agenda set dream_id = d_rumah where owner_id = v_uid and title = 'Konsultasi KPR di BSI';

  -- Event EClub (bila ada)
  insert into public.event_registrations (event_id, user_id, status, reminded, created_at)
    select id, v_uid, 'confirmed', true, pg_temp.wib(t - 20) from public.events where published and title ilike '%gathering%'
    order by starts_at desc limit 1
  on conflict do nothing;

  -- -------------------------------------------------------------------
  -- 11. Kelas & sertifikat
  -- -------------------------------------------------------------------
  insert into public.lesson_progress (user_id, lesson_id, completed_at)
    select v_uid, l.id, pg_temp.wib(t - 80 + (row_number() over (order by c.sort, l.sort))::int * 2, '21:00')
    from public.lessons l join public.courses c on c.id = l.course_id
    where c.sef_step is null or c.sef_step = 'personal_mapping'
  on conflict do nothing;
  insert into public.lesson_progress (user_id, lesson_id, completed_at)
    select v_uid, l.id, pg_temp.wib(t - 20 + (row_number() over (order by l.sort))::int * 3, '21:00')
    from public.lessons l join public.courses c on c.id = l.course_id
    where c.slug = (select slug from public.courses where sef_step = 'acquisition' order by sort limit 1)
    order by l.sort limit 3
  on conflict do nothing;
  insert into public.certificates (user_id, step, code, name, issued_at)
  values (v_uid, 'personal_mapping', 'EC-' || upper(substr(md5(v_uid::text || 'pm'), 1, 8)), 'Nisa Rahmawati', pg_temp.wib(t - 52, '21:10'))
  on conflict do nothing;

  -- -------------------------------------------------------------------
  -- 12. Pesanan Plus + affiliate (Rina & Dewi daftar lewat link Nisa)
  -- -------------------------------------------------------------------
  insert into public.orders (user_id, product, title, base_amount, amount, status, provider, coupon_code, discount, paid_at, created_at)
  values (v_uid, 'plus_yearly', 'EClub Plus Tahunan', 690000, 690000, 'paid', 'demo', 'NEWECLUB', 690000, pg_temp.wib(t - 60, '10:15'), pg_temp.wib(t - 60, '10:05'));
  insert into public.orders (user_id, product, title, base_amount, amount, status, provider, created_at)
  values (u_dewi, 'plus_yearly', 'EClub Plus Tahunan', 690000, 690000, 'pending', 'demo', pg_temp.wib(t - 45, '19:00')) returning id into v_o;
  update public.orders set status = 'paid', paid_at = pg_temp.wib(t - 45, '19:20') where id = v_o;
  update public.affiliate_commissions set created_at = pg_temp.wib(t - 45, '19:20'), available_at = pg_temp.wib(t - 38, '19:20') where order_id = v_o;
  insert into public.orders (user_id, product, title, base_amount, amount, status, provider, created_at)
  values (u_rina, 'plus_monthly', 'EClub Plus Bulanan', 79000, 79000, 'pending', 'demo', pg_temp.wib(t - 4, '20:00')) returning id into v_o;
  update public.orders set status = 'paid', paid_at = pg_temp.wib(t - 4, '20:10') where id = v_o;
  update public.affiliate_commissions set created_at = pg_temp.wib(t - 4, '20:10'), available_at = pg_temp.wib(t + 3, '20:10') where order_id = v_o;
  update public.profiles set plan = 'plus', plan_expires_at = pg_temp.wib(t - 45 + 365) where id = u_dewi;
  update public.profiles set plan = 'plus', plan_expires_at = pg_temp.wib(t - 4 + 30) where id = u_rina;
  insert into public.affiliate_payouts (user_id, amount, bank, status, note, created_at, processed_at)
  values (v_uid, 100000, 'BCA 1234567890 a.n. Nisa Rahmawati', 'paid', 'Komisi bulan lalu', pg_temp.wib(t - 25), pg_temp.wib(t - 24));

  -- -------------------------------------------------------------------
  -- 13. Komunitas & notifikasi
  -- -------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  insert into public.community_posts (body, circle, kind) values
    ('Alhamdulillah, project snack box PKK kemarin lunas dan labanya langsung saya sisihkan Rp1,2 juta untuk tabungan toko kue + Rp600 ribu untuk umrah Ibu. Ternyata kalau dicatat per project, kelihatan jelas untungnya berapa 😊', 'sustain', 'menang')
    returning id into v_a;
  update public.community_posts set created_at = pg_temp.wib(t - 29, '20:30') where id = v_a;
  perform set_config('request.jwt.claim.sub', u_dewi::text, true);
  insert into public.community_comments (post_id, body) values (v_a, 'MasyaAllah keren Mbak Nisa! Jadi semangat mulai catat per project juga.');
  insert into public.community_likes (post_id) values (v_a);
  perform set_config('request.jwt.claim.sub', '', true);
  update public.community_comments set created_at = pg_temp.wib(t - 29, '21:00') where post_id = v_a;

  insert into public.notifications (user_id, title, body, url, read_at, created_at) values
    (v_uid, 'Rina menyelesaikan tugas', 'Foto katalog produk Natal & Tahun Baru · bukti terlampir', '/tim/' || w_dapur, pg_temp.wib(t - 5, '17:00'), pg_temp.wib(t - 5, '16:00')),
    (v_uid, 'Rina menyebut Anda', 'Mentega sudah dibeli 4 kg ya Mbak…', '/tim/' || w_dapur, null, pg_temp.wib(t - 1, '15:20')),
    (v_uid, 'Dewi bergabung di Pengajian Ibu-ibu Al-Ikhlas', null, '/tim/' || w_ngaji, pg_temp.wib(t - 49), pg_temp.wib(t - 49)),
    (v_uid, 'Komisi affiliate baru 🎉', 'Teman Anda membeli EClub Plus. Komisi Rp15.800 masuk saldo tertunda.', '/affiliate', null, pg_temp.wib(t - 4, '20:10'));

  -- Notifikasi otomatis dari ratusan catatan contoh anggota dihapus supaya lonceng tidak penuh
  delete from public.notifications where user_id = v_uid and url like '/keuangan?b=%';

  -- -------------------------------------------------------------------
  -- 14. Saldo tabungan mimpi & riwayat kekayaan bersih
  -- -------------------------------------------------------------------
  update public.dreams d set saved_amount = coalesce((select sum(f.amount) from public.fin_dream_funds f where f.dream_id = d.id), 0)
    where d.user_id = v_uid and d.status = 'active';
  insert into public.networth_snapshots (user_id, month, net, updated_at)
    select v_uid, to_char(date_trunc('month', t) - make_interval(months => m), 'YYYY-MM'), (array[66800000, 64900000, 62100000, 60300000, 58600000])[m], now()
    from generate_series(1, 5) m;

  raise notice 'Selesai ✓ Akun demo Nisa siap. Kode affiliate: %', v_code;
end $$;

-- =====================================================================
-- PEMBERSIHAN (opsional): hapus semua data demo.
-- Hapus tanda "--" di 3 baris di bawah, lalu Run. Akun eclubteam001@gmail.com tetap ada, hanya isinya dikosongkan.
-- =====================================================================
-- delete from auth.users where email in ('fajar@demo.eclub.co.id', 'rina@demo.eclub.co.id', 'dewi@demo.eclub.co.id');
-- delete from public.orders where provider = 'demo';
-- update public.profiles set plan = 'free', plan_expires_at = null where id = (select id from auth.users where lower(email) = 'eclubteam001@gmail.com');
