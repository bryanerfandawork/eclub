#!/usr/bin/env python3
"""Menyusun berkas Al-Qur'an EClub (public/quran/v1) dan memeriksa keasliannya.

  python3 -I scripts/quran/build.py KEMENAG_DIR TANZIL_JSON public/quran/v1 src/lib/quran-meta.json

KEMENAG_DIR = berkas 1.json .. 114.json, isi "data" dari layanan resmi quran.kemenag.go.id, satu berkas per surat:
  https://web-api.qurankemenag.net/quran-ayah?start=0&limit=<jumlah ayat>&surah=<nomor>  (diambil 26 Des 2026)
TANZIL_JSON = dist/quran.json dari paket npm "quran-json" (teks Uthmani Tanzil), dipakai HANYA sebagai pembanding.

Teks tidak pernah diketik ulang. Yang diubah hanya letak spasi dan urutan tanda baca yang tertukar pada data itu
(daftar PATCH). Pemeriksaan di bawah menolak perubahan yang menambah atau mengurangi satu huruf atau harakat pun.
"""
import collections
import json
import re
import sys
import unicodedata

# (surat, ayat): [(salah, benar)]. Harakat yang mendahului hurufnya, lalu spasi yang hilang, lalu spasi berlebih.
PATCH = {
    (2, 177): [("وَفىِ", "وَفِى"), ("الْبِرَّاَنْ", "الْبِرَّ اَنْ")],
    (17, 58): [("فىِ", "فِى")],
    (21, 71): [("بٰرَكْناَ", "بٰرَكْنَا")],
    (2, 71): [("لَّاشِيَةَ", "لَّا شِيَةَ")],
    (2, 102): [("مَاشَرَوْا", "مَا شَرَوْا")],
    (2, 145): [("مَاجَاۤءَكَ", "مَا جَاۤءَكَ")],
    (2, 163): [("لَآاِلٰهَ", "لَآ اِلٰهَ")],
    (2, 246): [("وَقَدْاُخْرِجْنَا", "وَقَدْ اُخْرِجْنَا")],
    (3, 21): [("بِغَيْرِحَقٍّ", "بِغَيْرِ حَقٍّ")],
    (3, 67): [("مَاكَانَ", "مَا كَانَ")],
    (8, 47): [("بِمَايَعْمَلُوْنَ", "بِمَا يَعْمَلُوْنَ")],
    (8, 63): [("لَوْاَنْفَقْتَ", "لَوْ اَنْفَقْتَ")],
    (8, 67): [("مَاكَانَ", "مَا كَانَ"), ("عَزِيْزٌحَكِيْمٌ", "عَزِيْزٌ حَكِيْمٌ")],
    (8, 68): [("لَوْلَاكِتٰبٌ", "لَوْلَا كِتٰبٌ")],
    (8, 69): [("مِمَّاغَنِمْتُمْ", "مِمَّا غَنِمْتُمْ")],
    (9, 9): [("مَاكَانُوْا", "مَا كَانُوْا")],
    (11, 22): [("لَاجَرَمَ", "لَا جَرَمَ")],
    (11, 53): [("مَاجِئْتَنَا", "مَا جِئْتَنَا")],
    (36, 43): [("وَلَاهُمْ", "وَلَا هُمْ")],
    (38, 19): [("وَالطَّيْرَمَحْشُوْرَةً", "وَالطَّيْرَ مَحْشُوْرَةً")],
    (40, 53): [("وَلَقَدْاٰتَيْنَا", "وَلَقَدْ اٰتَيْنَا")],
    (42, 15): [("لَاحُجَّةَ", "لَا حُجَّةَ")],
    (43, 68): [("لَاخَوْفٌ", "لَا خَوْفٌ")],
    (45, 26): [("لَارَيْبَ", "لَا رَيْبَ")],
    (2, 205): [("وَ اللّٰهُ", "وَاللّٰهُ")],
    (3, 106): [("اَ كَفَرْتُمْ", "اَكَفَرْتُمْ")],
    (5, 58): [("بِاَ نَّهُمْ", "بِاَنَّهُمْ")],
    (9, 17): [("وَ فِى", "وَفِى")],
    (11, 32): [("فَاَ كْثَرْتَ", "فَاَكْثَرْتَ")],
    (43, 84): [("وَّ فِى", "وَّفِى")],
    (56, 51): [("الضَّاۤ لُّوْنَ", "الضَّاۤلُّوْنَ")],
}
# Beda ejaan yang sah antara mushaf Indonesia dan Tanzil, sudah diperiksa satu per satu.
EJAAN_SAH = {(10, 96), (72, 16)}

nfc = lambda t: re.sub(r"\s+", " ", unicodedata.normalize("NFC", t or "")).strip()


def kerangka(t):
    """Huruf mati saja: tanpa harakat, hamzah, alif, wau, ya (penulisannya memang berbeda antar mushaf)."""
    t = re.sub(r"[^\u0621-\u064a\u0671\u06cc\u06a9]", "", unicodedata.normalize("NFD", t))
    return re.sub(r"[\u0621-\u0627\u0648\u0649\u064a\u0671\u0640\u06cc]", "", t)


def main(src, tanzil, out, meta):
    rows, names = {}, []
    for s in range(1, 115):
        data = json.load(open(f"{src}/{s}.json", encoding="utf-8"))
        m = data[0]["surah"]
        names.append({
            "n": nfc(m["transliteration"]).replace("At-tahrim", "At-Tahrim"), "ar": nfc(m["arabic"]), "arti": nfc(m["translation"]),
            "c": int(m["num_ayah"]), "k": "Makkiyah" if m["location"].startswith("Mak") else "Madaniyah",
        })
        for r in data:
            rows[(int(r["surah_id"]), int(r["ayah"]))] = r

    text, dipakai = {}, 0
    for k, r in rows.items():
        t = nfc(r["arabic"])
        for salah, benar in PATCH.get(k, []):
            salah, benar = nfc(salah), nfc(benar)
            assert t.count(salah) == 1, (k, salah, t)
            baru = t.replace(salah, benar)
            a, b = (collections.Counter(unicodedata.normalize("NFD", x).replace(" ", "")) for x in (t, baru))
            assert a == b, ("huruf atau harakat berubah", k)
            t, dipakai = baru, dipakai + 1
        text[k] = t

    # Pemeriksaan jumlah: 114 surat, 6.236 ayat, 604 halaman, 30 juz, urutannya rapat.
    keys = sorted(rows)
    assert len(names) == 114 and len(keys) == 6236 and sum(n["c"] for n in names) == 6236
    assert all([a for s2, a in keys if s2 == s] == list(range(1, names[s - 1]["c"] + 1)) for s in range(1, 115))
    pages, juz, prev_p, prev_j = [], [], 0, 0
    for k in keys:
        p, j = int(rows[k]["page"]), int(rows[k]["juz"])
        assert p in (prev_p, prev_p + 1) and j in (prev_j, prev_j + 1), k
        if p != prev_p:
            pages.append(list(k))
        if j != prev_j:
            juz.append(list(k))
        prev_p, prev_j = p, j
    assert len(pages) == 604 and len(juz) == 30

    # Pembanding dari sumber yang berbeda: kerangka huruf setiap ayat harus sama dengan Tanzil.
    T = {(c["id"], v["id"]): v["text"] for c in json.load(open(tanzil, encoding="utf-8")) for v in c["verses"]}
    beda = {k for k in keys if kerangka(text[k]) != kerangka(T[k])}
    assert beda == EJAAN_SAH, beda

    per = lambda f: [[f((s, a)) for a in range(1, names[s - 1]["c"] + 1)] for s in range(1, 115)]
    dump = lambda name, o: open(f"{out}/{name}", "w", encoding="utf-8").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
    dump("arab.json", per(lambda k: text[k]))
    dump("arti.json", {
        "latin": per(lambda k: nfc(rows[k]["latin"])),
        "arti": per(lambda k: nfc(rows[k]["translation"])),
        "catatan": {f"{k[0]}:{k[1]}": nfc(rows[k]["footnotes"]) for k in keys if nfc(rows[k]["footnotes"])},
    })
    # Daftar surat, awal halaman, dan awal juz: kecil, ikut di dalam aplikasi.
    open(meta, "w", encoding="utf-8").write(json.dumps({"surat": names, "halaman": pages, "juz": juz}, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"6236 ayat, 604 halaman, 30 juz. Perbaikan spasi/urutan tanda: {dipakai}. Kerangka huruf sama dengan Tanzil (kecuali ejaan sah {sorted(EJAAN_SAH)}).")


if __name__ == "__main__":
    main(*sys.argv[1:5])
