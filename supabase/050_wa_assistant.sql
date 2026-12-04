-- 050: Asisten WhatsApp (catat lewat WA + ringkasan pagi).
-- Siapa yang mendapat fitur ini diatur di Admin > Paket (kolom Gratis / Plus / Pro AI: 0 = tidak dapat, kosong = dapat).
-- Bawaan: khusus EClub Pro AI. Aman dijalankan berulang (tidak menimpa pengaturan yang sudah diubah).
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('wa_assistant', 'Asisten WhatsApp', 'Catat keuangan, rencana, kebiasaan & syukur cukup dengan membalas WA. Setiap pagi dapat daftar kerja hari ini + yang terlewat.', 0, 0, null, null, true, 66)
on conflict (key) do nothing;
