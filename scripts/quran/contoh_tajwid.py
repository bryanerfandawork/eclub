"""Contoh ayat untuk "Cara membaca tajwid" (components/quran/tajwid.tsx).

python3 -I scripts/quran/contoh_tajwid.py public/quran/v1 src/lib/quran-tajwid-contoh.json
Potongan ayat, warna, dan artinya diambil dari arab.json, tajwid.json, dan kata.json, tidak pernah diketik.
"""
import json, os, re, sys

D, OUT = sys.argv[1:]
A, T, K = (json.load(open(os.path.join(D, f"{n}.json"), encoding="utf8")) for n in ("arab", "tajwid", "kata"))
HURUF = re.compile("[\u0621-\u063a\u0641-\u064a\u0671]")
# Urutan = TAJWID di src/lib/quran.ts. Isi: surat, ayat, kata pertama, kata terakhir (mulai 0), cara bacanya.
CONTOH = [
    [(114, 1, 2, 3, "birabbin-nnnaas"), (98, 7, 0, 0, "innn-na")],
    [(112, 1, 3, 3, "ahad, huruf d memantul"), (113, 1, 3, 3, "al-falaq, huruf q memantul")],
    [(113, 2, 0, 1, "minng syarri"), (105, 4, 0, 1, "tarmiihimmm bihijaaratim")],
    [(104, 4, 1, 1, "layummm-badzanna"), (98, 4, 6, 7, "mimmm ba'di")],
    [(99, 7, 4, 5, "khairayyy-yarah"), (106, 4, 1, 2, "ath'amahummm-min")],
    [(112, 4, 1, 2, "yakul-lahuu"), (101, 7, 2, 3, "'iisyatir-raadhiyah")],
    [(109, 2, 0, 1, "laaaa a'budu"), (108, 1, 0, 1, "innaaaa a'thainaaka")],
    [(110, 1, 1, 1, "jaaaa-a"), (98, 7, 5, 5, "ulaaaa-ika")],
    [(1, 7, 8, 8, "adh-dhaaaaaal-liin"), (80, 33, 2, 2, "ash-shaaaaaakh-khah")],
]


def kata(t):
    out = []
    for m in re.finditer("[^ ]+", t):
        if out and (not HURUF.search(m[0]) or not HURUF.search(t[out[-1][0] : out[-1][1]])):
            out[-1][1] = m.end()
        else:
            out.append([m.start(), m.end()])
    return out


hasil = []
for h, daftar in enumerate(CONTOH):
    baris = []
    for s, a, p, q, baca in daftar:
        t, x = A[s - 1][a - 1], T[s - 1][a - 1]
        w = kata(t)
        i, j = w[p][0], w[q][1]
        # Tanda di ujung (waqaf yang berdiri sendiri, rubu') tidak ikut.
        j = i + len(re.sub("( [^\u0621-\u064a]+)$", "", t[i:j]))
        warna = [v for n in range(0, len(x), 3) if x[n + 2] == h and x[n] >= i and x[n + 1] <= j for v in (x[n] - i, x[n + 1] - i, h)]
        assert warna, (h, s, a)
        arti = " ".join(K["d"][n].split("/")[0] for n in K["k"][s - 1][a - 1][p : q + 1])
        baris.append({"s": s, "a": a, "t": t[i:j], "w": warna, "arti": arti, "baca": baca})
    hasil.append(baris)
json.dump(hasil, open(OUT, "w", encoding="utf8"), ensure_ascii=False, indent=1)
for h, b in enumerate(hasil):
    for c in b:
        print(h, c["s"], c["a"], c["t"], "|", c["arti"], "|", c["baca"], "|", [c["t"][c["w"][n] : c["w"][n + 1]] for n in range(0, len(c["w"]), 3)])
