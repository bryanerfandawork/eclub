-- 045: Catat banyak transaksi sekaligus.
-- Ketik transaksi (Asisten Catat tanpa AI, termasuk banyak transaksi dalam satu kalimat) sekarang gratis untuk semua.
-- Baris fin_smart di Admin > Paket kini hanya mengatur fitur AI: foto nota & pembacaan AI.
update public.plan_features
set label = 'Foto nota & AI catat pintar',
    description = 'Foto nota/struk langsung jadi catatan, dan AI membaca kalimat yang rumit. Ketik transaksi biasa (bisa banyak sekaligus) gratis untuk semua.'
where key = 'fin_smart';
