-- EClub tahap 90: Toko Avatar menjual BAJU dan GERAKAN (Ridha, 14 Des 2026).
--  * Baju (slot "body"): koko, hoodie, batik, jersey merah no. 7, jersey Merah Putih no. 10, jas pengusaha.
--    Semua desain umum, tanpa logo/nama klub atau merek apa pun.
--  * Gerakan (gerak_*): dibeli sekali, tombolnya muncul di Taman Tumbuh. Bisa dihadiahkan/dijual seperti barang koleksi.
--  * Belanja tetap khusus Plus (avatar_buy). Gratis tetap bisa mencoba & melihat gerakannya.
-- Butuh SQL 085 + 088. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan ulang.

insert into public.avatar_catalog (key, price, rarity) values
  ('koko', 100, 'biasa'),
  ('hoodie', 120, 'biasa'),
  ('batik', 160, 'langka'),
  ('jersey_merah', 180, 'langka'),
  ('jersey_merahputih', 220, 'epik'),
  ('jas', 260, 'epik'),
  ('gerak_pantul', 100, 'biasa'),
  ('gerak_moonwalk', 150, 'langka'),
  ('gerak_gasing', 150, 'langka'),
  ('gerak_juara', 220, 'epik')
on conflict (key) do nothing;

update public.plan_features
  set description = 'Tukar poin dengan topi, kacamata, baju (jersey, batik, jas), gerakan avatar, dan barang koleksi; kirim hadiah ke teman; jual-beli di Pasar Koleksi; hadiah jalur emas tiap Musim. Akun Gratis bisa melihat, mencoba, memperbesar gambar, menerima hadiah, dan ikut jalur biasa Musim.'
  where key = 'avatar_shop';

notify pgrst, 'reload schema';
