#!/usr/bin/env python3
"""Menyusun arti per kata (kata.json) dan warna tajwid (tajwid.json), lalu memeriksa kecocokannya.

  python3 -I scripts/quran/kata_tajwid.py WORDBYWORD_DB UTHMANI_JSON ANNOTATIONS_JSON public/quran/v1

WORDBYWORD_DB   = app/src/main/assets/databases/wordbyword.db, github.com/SadaqaWorks/Word-By-Word-Quran-Android (MIT)
UTHMANI_JSON    = editions/uthmani-hafs.json, github.com/quran-ws/quran-tajweed (letak tajwid diukur pada teks ini)
ANNOTATIONS_JSON = uthmani-hafs.json, paket npm @quran.ws/tajweed-annotations (CC BY 4.0)

Teks Arab yang ditampilkan tetap teks Kementerian Agama (arab.json) dan tidak diubah sama sekali. Kedua data ini
hanya ditempelkan ke atasnya, kata demi kata dan huruf demi huruf. Skrip berhenti bila ada yang tidak cocok.
"""
import collections
import json
import os
import re
import sqlite3
import sys

DB, UTHMANI, ANOTASI, OUT = sys.argv[1:5]
arab = json.load(open(os.path.join(OUT, "arab.json"), encoding="utf8"))

HURUF = re.compile("[\u0621-\u063a\u0641-\u064a\u0671]")
# ە adalah tempat tanda waqaf pada data Kemenag, bukan huruf bacaan. Tatwil (ـ) hanya penyangga hamzah.


def kata(t):
    """Sama dengan kataArab() di src/lib/quran.ts: tanda waqaf dan tanda rubu' menempel pada katanya."""
    out = []
    for k in t.split(" "):
        if not k:
            continue
        if out and (not HURUF.search(k) or not HURUF.search(out[-1])):
            out[-1] += "\u00a0" + k
        else:
            out.append(k)
    return out


def rangka(t):
    t = re.sub("[\u0649\u0626]", "\u064a", t).replace("\u0624", "\u0648").replace("\u0629", "\u0647")
    return re.sub("[^\u0628-\u063a\u0641-\u0648\u064a]", "", t)


# ---------- Arti per kata ----------
# Urutan arti Indonesia di sumber benar, tetapi barisnya bergeser: di tiga ayat ini artinya untuk 2 kata,
# sedangkan kolom Arabnya 1 kata. Baris arti disusun ulang dengan jumlah kata yang sebenarnya.
LEBIH = {(2, 181): 14, (8, 6): 12, (13, 37): 20}
c = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
baris = c.execute("select surah_id, verse_id, words_id, words_ar, translate_indo from bywords order by surah_id, verse_id, words_id").fetchall()
jumlah = collections.Counter((s, a) for s, a, *_ in baris)
arabnya = collections.defaultdict(list)
for s, a, _, ar, _ in baris:
    arabnya[s, a].append(ar)
urut = [(r[4] or "").strip() for r in baris]
# Tiga arti terakhir (An-Nas ayat 6) terpotong dari sumber karena pergeseran itu.
urut += ["dari", "jin", "dan manusia"]
assert sum(jumlah.values()) + 3 == len(urut)
arti = {}
i = 0
for s, a in sorted(jumlah):
    n = LEBIH.get((s, a), jumlah[s, a])
    arti[s, a] = urut[i : i + n]
    i += n
assert i == len(urut), (i, len(urut))

# Panggilan dan kata yang di sumber hanya berisi "????" atau kosong. Kuncinya kata Arab tanpa harakat.
polos = lambda t: re.sub("[^\u0621-\u063a\u0641-\u064a]", "", t.replace("ٱ", "ا"))
KOSONG = {
    "يادم": "wahai Adam", "ياقوم": "wahai kaumku", "يقوم": "wahai kaumku", "ويقوم": "dan wahai kaumku", "يموسى": "wahai Musa", "ياولى": "wahai orang-orang yang mempunyai",
    "يأولى": "wahai orang-orang yang mempunyai", "يأولي": "wahai orang-orang yang mempunyai", "يمريم": "wahai Maryam", "يعيسى": "wahai Isa", "يأهل": "wahai penduduk/ahli",
    "يليتنى": "alangkah baiknya sekiranya aku", "يليتنا": "alangkah baiknya sekiranya kami", "أن": "bahwa", "يحسرتنا": "alangkah menyesalnya kami", "يمعشر": "wahai golongan",
    "ويادم": "dan wahai Adam", "يصلح": "wahai Saleh", "أوأمن": "atau apakah merasa aman", "يفرعون": "wahai Fir'aun", "ينوح": "wahai Nuh", "يأرض": "wahai bumi", "ويسماء": "dan wahai langit",
    "يهود": "wahai Hud", "يإبرهيم": "wahai Ibrahim", "يلوط": "wahai Lut", "يبشرى": "alangkah gembiranya", "يصىحبى": "wahai kedua temanku", "يإبليس": "wahai Iblis", "إبرهيم": "Ibrahim",
    "أولم": "dan apakah tidak", "القرنين": "Zulqarnain", "يذا": "wahai", "يزكريا": "wahai Zakaria", "ييحيى": "wahai Yahya", "يهرون": "wahai Harun", "ينار": "wahai api", "يهمن": "wahai Haman",
    "يعبادى": "wahai hamba-hamba-Ku", "أنما": "bahwa apa", "ينساء": "wahai istri-istri", "يحسرة": "alangkah besarnya penyesalan", "ولا": "dan tidak", "يداود": "wahai Daud",
    "يعباد": "wahai hamba-hamba-Ku", "يحسرتى": "alangkah besar penyesalanku", "يملك": "wahai Malik", "يقومنا": "wahai kaum kami", "أوءاباؤنا": "apakah juga nenek moyang kami", "يأيتها": "wahai",
}
# Arti di sumber yang keliru atau salah tulis, dibetulkan EClub. Nomor katanya mengikuti sumber.
BETUL = """
1:4:1 Pemilik|2:8:7 dan pada hari|2:33:4 dengan nama-namanya|2:60:5 lalu Kami berfirman|2:67:20 orang-orang yang jahil/bodoh|2:174:9 dan mereka menukar|2:178:8 orang-orang yang dibunuh
2:179:5 wahai orang-orang yang mempunyai|2:179:6 akal|2:205:10 dan keturunan|2:235:5 kamu sindirkan|2:249:31 dia menyeberanginya|2:271:7 kamu menyembunyikannya|2:273:16 menjaga diri dari meminta|2:280:9 kamu menyedekahkan
3:10:3 kafir|3:13:22 siapa yang|3:24:13 apa yang|3:24:14 selalu mereka|3:37:31 siapa yang|3:167:27 tidak ada|3:191:8 dan mereka memikirkan
4:9:3 seandainya|4:9:4 mereka meninggalkan|4:10:9 ke dalam|4:10:10 perut mereka|4:17:6 (mereka) mengerjakan|4:24:3 para wanita|4:25:3 mampu|4:38:1 dan orang-orang yang|4:56:2 orang-orang yang
4:58:23 adalah Dia|4:59:25 demikian itu|4:85:15 bagian|4:89:8 maka janganlah|4:92:4 bahwa|4:107:12 adalah|4:128:10 dosa|4:157:24 tidak
5:2:28 mendorong kamu berbuat dosa|5:45:21 penebus (dosa)|5:46:13 dan Kami telah memberinya|5:103:9 wasilah (anak kambing tertentu)
6:6:19 lebat|6:23:9 Tuhan kami|6:31:5 dengan pertemuan|6:42:2 Kami telah mengutus|6:59:13 dan tidak|6:61:17 melalaikan kewajibannya|6:99:24 menjulur|6:109:1 dan mereka bersumpah|6:124:21 (mereka) berbuat dosa|6:148:30 tidak
7:33:16 kamu mempersekutukan|7:36:8 neraka|7:80:8 mendahului kamu|7:89:19 kami kembali|7:155:23 tidak lain|7:167:5 atas/kepada mereka
8:6:4 sesudah|8:6:5 apa yang|8:19:12 kamu kembali|8:67:2 patut|9:114:6 melainkan|9:126:1 dan tidakkah|9:126:2 mereka memperhatikan
10:46:3 sebagian|10:102:7 yang telah berlalu|10:107:16 Dia limpahkan|11:40:7 Kami berfirman|12:4:8 satu (sebelas)|12:4:9 belas|12:36:5 berkata|12:40:16 tidak|12:67:19 tidak|12:111:16 sebelumnya
13:5:25 mereka kekal|13:16:14 mereka menguasai|14:11:4 tidaklah|14:31:3 orang-orang yang|14:32:23 dan Dia menundukkan|14:44:23 tidak|16:48:1 dan apakah tidak|16:103:6 mengajarinya|16:106:16 dengan kekafiran
17:9:11 (mereka) mengerjakan|17:10:2 orang-orang yang|17:13:4 catatan amalnya|17:19:11 usaha mereka|17:45:12 tertutup|17:47:13 berkata|17:59:7 bahwa
18:17:17 tempat yang luas|18:29:20 mereka diberi pertolongan (minum)|18:45:11 dengannya|18:50:26 pengganti|18:62:10 perjalanan kita|18:73:7 kamu membebani aku|18:83:3 pemilik (nama)|18:86:15 wahai pemilik (nama)|18:94:2 wahai pemilik (nama)
18:100:5 dengan jelas|19:23:7 alangkah baiknya sekiranya aku|19:26:3 dan bersenang hatilah|19:71:4 mendatanginya|20:5:3 'Arsy|20:18:4 aku bertumpu|20:55:3 dan ke dalamnya|20:63:6 bahwa|20:91:2 tidak akan|20:119:6 kepanasan
21:16:1 dan tidak|21:16:2 Kami menciptakan|21:18:8 dia|21:20:5 mereka berhenti|21:25:1 dan tidak|21:25:2 Kami mengutus|21:47:1 dan Kami akan meletakkan|21:52:8 yang|21:72:1 dan Kami telah menganugerahkan|21:75:1 dan Kami telah memasukkannya|21:85:1 dan Ismail
21:87:1 dan pemilik (nama)|21:109:7 dan tidak|21:109:8 aku mengetahui|22:1:3 bertakwalah kamu|22:2:17 mereka|22:78:19 menamakan kamu|23:23:7 wahai kaumku|23:25:1 tidaklah|23:28:2 kamu telah berada|23:50:10 tempat yang tenang|23:76:4 maka tidak|23:76:5 mereka tunduk|23:79:3 mengembangbiakkan kamu
23:82:3 kami telah mati|23:86:7 'Arsy|23:101:6 pertalian keturunan|23:105:1 bukankah|24:53:11 ketaatan|24:53:12 yang baik/dikenal|24:58:23 tengah hari|24:60:1 dan perempuan-perempuan tua
25:4:4 tidak lain|25:4:5 ini|25:20:1 dan tidak|25:20:2 Kami mengutus|25:32:8 sekaligus|25:33:1 dan tidaklah|25:33:2 mereka datang kepadamu|25:39:4 perumpamaan|25:63:9 menyapa mereka|25:67:11 pertengahan|26:14:1 dan bagi mereka|26:99:4 orang-orang yang berdosa
26:146:4 di sini|26:193:4 yang tepercaya|26:210:3 dengannya (Al-Qur'an)|27:19:7 berilah aku ilham|27:22:3 lama|27:83:6 segolongan|28:57:9 dan apakah tidak|28:57:14 didatangkan|28:80:14 diperolehnya
29:8:10 tidak ada|29:24:1 maka tidak|29:24:2 adalah|29:47:11 mereka ini|31:10:13 dan Dia mengembangbiakkan|31:32:11 Dia menyelamatkan mereka|31:33:24 menipu kamu|33:10:13 tenggorokan|33:13:22 tidak lain|33:42:1 dan bertasbihlah
33:48:7 dan bertawakallah|33:53:16 waktu masaknya|33:56:12 dan ucapkanlah salam|34:11:4 dan ukurlah|34:33:18 dan mereka menyembunyikan|34:43:19 tidak lain|35:8:10 menyesatkan|35:8:11 siapa yang|35:8:14 siapa yang|35:10:14 menaikkannya|35:25:11 dan dengan zabur (kitab-kitab)
35:41:10 tidak|36:1:1 Ya Sin|36:14:9 sesungguhnya kami|36:31:11 mereka kembali|36:33:5 Kami hidupkan bumi itu|36:33:6 dan Kami keluarkan|36:33:7 darinya|36:35:4 dan bukan|36:41:1 dan suatu tanda|37:36:3 akan meninggalkan|37:47:7 mereka mabuk|37:64:4 di|37:125:2 Ba'l (nama berhala)
38:3:8 padahal bukan|38:24:7 kambing-kambingnya|38:48:3 dan Ilyasa'|38:62:8 kami menganggap mereka|40:55:12 dan pagi hari|40:70:1 orang-orang yang|40:85:2 ada (tidak)|42:33:5 maka jadilah kapal-kapal itu|43:18:7 perbantahan|43:58:14 suka bertengkar
44:35:1 tidak lain|46:4:15 bersekutu|46:9:8 aku mengetahui|47:3:18 perumpamaan mereka|47:4:13 pembebasan|47:4:20 beban-bebannya|47:4:25 Dia membalas|47:4:37 Dia menyia-nyiakan|47:7:9 telapak kakimu/kedudukanmu|47:10:9 orang-orang yang|47:15:20 khamar|47:18:10 tanda-tandanya
47:30:8 nada/kiasan|48:25:9 tertahan|49:11:6 suatu kaum|49:11:36 bertobat|50:6:7 Kami membangunnya|50:17:7 kiri|50:27:5 aku menyesatkannya|52:47:3 zalim|53:28:11 dugaan|53:30:4 pengetahuan|53:32:7 kesalahan-kesalahan kecil|53:51:3 Dia menyisakan
54:5:3 maka tidak|54:5:4 berguna|54:9:9 dan dia dibentak/diancam|54:10:2 Tuhannya|54:26:3 siapa yang|55:12:3 kulit/daun|55:27:6 dan kemuliaan|55:76:5 dan permadani|56:51:2 sesungguhnya kamu|56:75:4 bintang-bintang|57:4:26 yang naik|57:5:2 kerajaan|57:10:31 telah menjanjikan|57:27:17 rasa santun|57:27:21 tidak
58:2:9 tidak lain|58:3:2 (mereka) menzihar|58:19:15 yang rugi|59:14:12 permusuhan mereka|59:23:11 Yang Mengaruniakan Keamanan|59:23:15 Yang Memiliki Keagungan|60:4:26 permusuhan|60:12:16 berzina|60:13:13 akhirat|61:7:12 dan Allah|63:3:4 kemudian|64:7:8 ya, pasti
65:12:3 menciptakan|67:3:18 keretakan|67:4:8 tunduk/kecewa|67:4:10 letih|67:16:5 bahwa|68:17:9 mereka akan memetiknya|68:27:3 orang-orang yang tidak mendapat apa-apa|69:25:7 alangkah baiknya sekiranya aku|70:29:1 dan orang-orang yang
71:23:11 Yaguts|71:25:6 maka tidak|73:10:6 dengan cara menjauh|73:13:3 yang menyumbat kerongkongan|73:17:8 beruban|74:20:1 kemudian|74:47:3 kepastian (kematian)|75:4:4 atas/untuk|79:3:1 dan yang melayang|79:30:4 Dia hamparkannya|79:45:4 siapa yang
80:28:1 dan anggur|80:31:2 dan rumput-rumputan|81:16:1 yang beredar|81:27:1 tidak lain|86:13:3 pemisah (hak dan batil)|86:17:3 berilah mereka tangguh|87:16:4 dunia|88:13:2 tempat-tempat duduk|88:22:1 bukanlah kamu|90:3:1 dan demi bapak|90:7:4 melihatnya
92:12:3 petunjuk|92:13:1 dan sesungguhnya|92:13:2 milik Kami|92:13:3 akhirat|92:13:4 dan dunia|92:14:1 maka Aku peringatkan kamu|92:14:2 api (neraka)|100:2:2 dengan memercikkan api|100:9:4 dikeluarkan|106:1:2 orang-orang Quraisy|107:5:3 dari|108:2:3 dan berkurbanlah
111:3:4 bergejolak|113:4:3 perempuan-perempuan yang meniup|34:10:8 bersamanya (Daud)
"""
for x in BETUL.replace("\n", "|").split("|"):
    if not x.strip():
        continue
    k, v = x.strip().split(" ", 1)
    s, a, n = map(int, k.split(":"))
    arti[s, a][n - 1] = v

EJA = [
    (r"\bdi ?(atas|dalam|luar|belakang|depan|antara|sekitar|bawah|sisi|samping|hadapan|muka|tengah)", r"di \1"), (r"\bke ?(dalam|atas|luar|bawah|tengah|hadapan)\b", r"ke \1"),
    (r"\bdi bawahnya", "di bawahnya"), (r"dz?h?alim\b", "zalim"), (r"s[yh]+ai?t+h?an", "setan"), (r"\brezki", "rezeki"), (r"akherat", "akhirat"), (r"\b(solat|sholat|shalat)", "salat"), (r"\badzab", "azab"),
    (r"\bummat", "umat"), (r"do'a", "doa"), (r"[Jj]um'at", "Jumat"), (r"\bsorga", "surga"), (r"\bputera", "putra"), (r"mu'min", "mukmin"), (r"\bizin(nya)", r"izin\1"), (r"dari ?pada", "daripada"),
    (r"dariapa", "dari apa"), (r"\bdari padanya", "darinya"), (r"([a-z])(Nya|Ku|Mu)\b", r"\1-\2"), (r"\bfikir", "pikir"), (r"berfikir", "berpikir"), (r"Rabbnya", "Tuhannya"), (r"û", "u"), (r"â", "a"), (r"î", "i"),
    (r"\u00ad", ""), (r"\bmendapati?kan\b", "mendapatkan"), (r"\b(\w+) \1\b(?!-)", r"\1"), (r"`", "'"), (r"\s+", " "), (r"\s*/\s*", "/"), (r"(\w)\(", r"\1 ("), (r"\)(\w)", r") \1"),
]
# Salah ketik di sumber, kata demi kata (garis bawah = spasi).
KETIK = dict(x.split(":") for x in """
demikan:demikian demikianitu:demikian_itu permungsuhan:permusuhan meyerahkan:menyerahkan membals:membalas mwmberi:memberi meraka:mereka merka:mereka mangetahui:mengetahui
alehmu:olehmu apai:api bertkawalah:bertakwalah bertkawa:bertakwa menundukan:menundukkan menampakan:menampakkan peunjuk:petunjuk petujuk:petunjuk perempua:perempuan
perumpaannya:perumpamaannya kedzaliman:kezaliman kedzalimannya:kezalimannya berrendah:berendah membei:memberi memeberi:memberi kepaan:kepapaan menurun:temurun
meghalang:menghalang Rsul:Rasul RAsul:Rasul Engaku:Engkau hukkum:hukum tiu:itu oran:orang memilkul:memikul memunuh:membunuh dihacurkan:dihancurkan menguasi:menguasai
dalammya:dalamnya dalammnya:dalamnya menyetentuh:menyentuh Pemlihara:Pemelihara seandaiannya:seandainya mamandangnya:memandangnya merekaberkata:mereka_berkata
kapada:kepada kapadamu:kepadamu mengetahu:mengetahui mailaikat:malaikat dilak:disegel menfitnah:memfitnah mengembalikanya:mengembalikannya AKu:Aku talah:telah
tetang:tentang da:dan ketaqwaannya:ketakwaannya taqwa:takwa kedahsetan:kedahsyatan menwahyukan:mewahyukan sesorang:seseorang kekayaanya:kekayaannya
penyempurnaanya:penyempurnaannya kedurhakaanya:kedurhakaannya mempercaya:mempercayai berperasangka:berprasangka naraka:neraka denganyang:dengan_yang
ditingalkan:ditinggalkan pergauillah:pergaulilah bertayamunlah:bertayamumlah ijin:izin idzin:izin telor:telur nafas:napas dirubah:diubah merubahnya:mengubahnya
kemudlaratan:kemudaratan memudlaratkan:memudaratkan mudharatkan:mudaratkan mudharat:mudarat lebaran:lembaran amal-pamal:amal-amal sesungguhya:sesungguhnya
mensucikannya:menyucikannya mencemoohkan:mencemooh rizkinya:rezekinya Hikmat:Hikmah kegoncangan:keguncangan dinasehatkan:dinasihatkan nasehati:nasihati
menasehatkan:menasihatkan nasehatku:nasihatku nasehatkan:nasihatkan silahkan:silakan berobah:berubah lobang:lubang syareat:syariat tauladan:teladan memekakan:memekakkan
arab:Arab injil:Injil quran:Quran qur'an:Qur'an allah:Allah fir'aun:Fir'aun yahudi:Yahudi jibril:Jibril taurat:Taurat yusuf:Yusuf maryam:Maryam zabur:Zabur khaidir:Khidir
samiri:Samiri
""".split())
KETIK_POLA = re.compile(r"(?<![\w'])(" + "|".join(sorted(map(re.escape, KETIK), key=len, reverse=True)) + r")(?![\w'])")
# "tertengah" dan sejenisnya tidak terkena karena polanya memakai batas kata.


def rapi(t):
    t = re.sub(r"([a-z])-?N[Yy][Aa]\b", r"\1Nya", t).replace("sesungguhNya", "sesungguhnya")
    t = re.sub(r"([a-z])-?KU(lah)?\b", r"\1-Ku\2", t).replace("berTuhan", "bertuhan")
    t = re.sub(r"([a-z])Kulah\b", r"\1-Kulah", t)
    t = KETIK_POLA.sub(lambda m: KETIK[m[1]].replace("_", " "), t)
    for a, b in EJA:
        t = re.sub(a, b, t)
    return t.strip()


for (s, a), l in arti.items():
    w = list(arabnya[s, a])
    for j, x in enumerate(l):
        if "??" in x or not x:
            p = polos(w[j])
            assert p in KOSONG, (s, a, j + 1, w[j], p)
            x = KOSONG[p]
        l[j] = rapi(x)

# Kemenag menulis dua kata ini serangkai, atau sebaliknya. [] = nomor kata sumber untuk tiap kata Kemenag.
SATU = {(2, 181): (3, "setelah"), (8, 6): (4, "sesudah"), (13, 37): (8, "sesudah"), (15, 7): (1, "mengapa tidak"), (23, 44): (5, "setiap kali")}
DUA = {(4, 78): (1, "di mana", "saja"), (31, 27): (2, "sesungguhnya", "apa yang"), (72, 16): (1, "dan bahwa", "jika")}
for (s, a), (n, v) in SATU.items():
    arti[s, a][n - 1 : n + 1] = [v]
for (s, a), (n, v, x) in DUA.items():
    arti[s, a][n - 1 : n] = [v, x]

kamus = collections.Counter(x for l in arti.values() for x in l)
daftar = [x for x, _ in kamus.most_common()]
no = {x: i for i, x in enumerate(daftar)}
hasil = []
tidak = []
for s, S in enumerate(arab, 1):
    baru = []
    for a, t in enumerate(S, 1):
        k = kata(t)
        l = arti[s, a]
        assert len(k) == len(l), ("jumlah kata", s, a, len(k), len(l))
        if (s, a) not in LEBIH and (s, a) not in SATU and (s, a) not in DUA:
            for x, y in zip(k, arabnya[s, a]):
                if rangka(x) != rangka(y):
                    tidak.append((s, a, x, y))
        baru.append([no[x] for x in l])
    hasil.append(baru)
assert all(x and "?" not in x.rstrip("?") for x in daftar)
print("arti per kata:", sum(map(len, arti.values())), "kata,", len(daftar), "arti berbeda; ejaan berbeda:", len(tidak))
for x in tidak:
    print("  ", *x)

# ---------- Tajwid ----------
# Urutan = nomor warna di TAJWID (src/lib/quran.ts). Yang belakangan menang bila dua hukum bertemu di satu huruf.
HUKUM = [
    ("ghunnah", r"^(noon|meem)-mushaddadah"),
    ("qalqalah", r"^qalqalah"),
    ("ikhfa", r"^ikhfa"),
    ("iqlab", r"^iqlab"),
    ("idgham bighunnah", r"^idgham-(bi-ghunnah|shafawi)"),
    ("idgham bilaghunnah", r"^idgham-bila-ghunnah"),
    ("mad jaiz", r"^madd-(munfasil|silah-kubra)"),
    ("mad wajib", r"^madd-muttasil"),
    ("mad lazim", r"^madd-lazim"),
]
U = json.load(open(UTHMANI, encoding="utf8"))["ayahs"]
N = json.load(open(ANOTASI, encoding="utf8"))
macam = {}
for i, r in enumerate(N["ruleIds"]):
    for n, (_, p) in enumerate(HUKUM):
        if re.match(p, r):
            macam[i] = n

DASAR = re.compile("[\u0621-\u063a\u0641-\u064a\u0671]")
SAMA = {"ٱ": "ا", "أ": "ا", "إ": "ا", "آ": "ا", "ء": "ا", "ؤ": "و", "ئ": "ي", "ى": "ي", "ة": "ه"}


def gugus(t):
    """Huruf beserta harakatnya: [awal, akhir, huruf]. Spasi dan tanda waqaf bukan bagian huruf."""
    out = []
    for i, ch in enumerate(t):
        if DASAR.match(ch):
            out.append([i, i + 1, SAMA.get(ch, ch)])
        elif out and ch not in " \u00a0" and not "\u06d4" <= ch <= "\u06db" and ch not in "\u06de\u06e9\u08d6" and out[-1][1] == i:
            out[-1][1] = i + 1
    return out


def jodoh(x, y):
    """Memasangkan huruf teks Uthmani dengan huruf teks Kemenag. Yang boleh tidak berpasangan hanya alif, wau, ya."""
    lemah = set("اوي")
    n, m = len(x), len(y)
    D = [[0] * (m + 1) for _ in range(n + 1)]
    g = lambda ch: 1 if ch in lemah else 9
    for i in range(1, n + 1):
        D[i][0] = D[i - 1][0] + g(x[i - 1][2])
    for j in range(1, m + 1):
        D[0][j] = D[0][j - 1] + g(y[j - 1][2])
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            a, b = x[i - 1][2], y[j - 1][2]
            t = 0 if a == b else 1.5 if a in lemah and b in lemah else 99
            D[i][j] = min(D[i - 1][j - 1] + t, D[i - 1][j] + g(a), D[i][j - 1] + g(b))
    P = {}
    i, j = n, m
    while i and j:
        a, b = x[i - 1][2], y[j - 1][2]
        t = 0 if a == b else 1.5 if a in lemah and b in lemah else 99
        if D[i][j] == D[i - 1][j - 1] + t:
            P[i - 1] = j - 1
            i, j = i - 1, j - 1
        elif D[i][j] == D[i - 1][j] + g(a):
            i -= 1
        else:
            j -= 1
    return P, D[n][m]


tajwid = []
jum = collections.Counter()
lolos = collections.Counter()
aneh = []
for s, S in enumerate(arab, 1):
    baru = []
    for a, t in enumerate(S, 1):
        u = U[f"{s}:{a}"]
        x, y = gugus(u), gugus(t)
        P, biaya = jodoh(x, y)
        if biaya >= 9:
            aneh.append((s, a, biaya))
        warna = {}
        for r in sorted((r for r in N["spans"].get(f"{s}:{a}", []) if r[2] in macam), key=lambda r: macam[r[2]]):
            w = macam[r[2]]
            p, q = (r[3], r[4]) if len(r) > 4 else (r[0], r[1])
            kena = [i for i, h in enumerate(x) if h[0] < q and h[1] > p]
            tuju = [P[i] for i in kena if i in P]
            if HUKUM[w][0].startswith("mad"):
                # Huruf mad di teks Kemenag selalu bertanda panjang. Cari di huruf yang sama atau tepat di sebelahnya.
                near = sorted({j + d for j in (tuju or [P[i - 1] for i in kena if i - 1 in P]) for d in (0, 1, -1) if 0 <= j + d < len(y)}, key=lambda j: min(abs(j - z) for z in tuju or [j]))
                tanda = [j for j in near if re.search("[\u06e4\u0653\u0622]", t[y[j][0] : y[j][1]])]
                lolos[HUKUM[w][0], bool(tanda)] += 1
                tuju = tanda[:1] if tanda else []
                # Tidak diberi tanda panjang oleh Kemenag, umumnya karena ada tanda waqaf di situ: tidak diwarnai.
                if not tanda and not re.search("[\u06d6-\u06dc]", u[r[0] : r[1]]):
                    aneh.append((s, a, HUKUM[w][0], u[r[0] : r[1]]))
            elif not tuju:
                aneh.append((s, a, HUKUM[w][0], u[r[0] : r[1]]))
            jum[HUKUM[w][0]] += bool(tuju)
            for j in tuju:
                warna[j] = w
        # Kemenag memberi tanda panjang sendiri: ۤ untuk mad wajib dan lazim, ٓ untuk mad jaiz. Tanda yang belum
        # berwarna mengikuti tanda itu, dan warna yang berlawanan dengan tandanya dihitung sebagai ketidakcocokan.
        for j, h in enumerate(y):
            g = t[h[0] : h[1]]
            if not re.search("[\u06e4\u0653\u0622]", g):
                continue
            if warna.get(j, -1) < 6:
                warna[j] = (8 if "ال" in t[h[1] : h[1] + 2] and h[2] == "ا" and "\u06e4" in g else 7) if "\u06e4" in g else 6
                lolos["mengikuti tanda Kemenag", HUKUM[warna[j]][0]] += 1
            elif "\u06e4" not in g and warna[j] == 7:
                # يٰٓاَيُّهَا dan هٰٓؤُلَاۤءِ: sumber tajwid menghitungnya wajib karena tulisannya serangkai, Kemenag menandainya jaiz.
                warna[j] = 6
                lolos["wajib di sumber, jaiz menurut Kemenag"] += 1
            elif "\u06e4" in g and warna[j] == 6:
                assert (s, a) == (27, 59), (s, a)  # ءٰۤاللّٰهُ
                warna[j] = 8
        # Hukum antarkata berlaku bila bacaannya disambung. Di tempat Kemenag memasang tanda waqaf atau tidak memasang
        # tasydid dan mim kecilnya, hurufnya tidak diwarnai.
        for j in sorted(warna):
            g, akhir = t[y[j][0] : y[j][1]], y[j][1]
            lanjut = t[akhir : y[j + 1][1]] if j + 1 < len(y) else ""
            if warna[j] == 0 and "\u0651" not in g:
                buang = "ghunnah tanpa tasydid (awal ayat)"
            elif warna[j] == 2 and re.search("[\u06d6-\u06dc]", lanjut):
                buang = "ikhfa di tanda waqaf"
            elif warna[j] == 3 and "\u06e2" not in g + lanjut and "\u06ed" not in g + lanjut and "\u06e8" not in g + lanjut:
                if j + 1 < len(y) and y[j + 1][2] == "ا" and "\u06e2" in t[y[j + 1][0] : y[j + 1][1] + 2]:
                    continue
                buang = "iqlab tanpa mim kecil"
            else:
                continue
            lolos["dilepas: " + buang] += 1
            del warna[j]
        for j in sorted(warna):
            # Idgham: huruf sesudahnya wajib bertasydid di teks Kemenag. Yang tidak, dilepas berpasangan.
            if warna.get(j) not in (4, 5) or warna.get(j + 1) == warna[j] or "\u0651" in t[y[j][0] : y[j][1]]:
                continue
            lolos["dilepas: idgham tanpa tasydid"] += 1
            z = j
            while warna.get(z) == warna.get(j) and z >= 0 and "\u0651" not in t[y[z][0] : y[z][1]] and z > j - 3:
                z -= 1
            for v in range(z + 1, j + 1):
                warna.pop(v, None)
        # Pembanding lain dari tanda baca Kemenag sendiri.
        for j, w in warna.items():
            g = t[y[j][0] : y[j][1]]
            if w == 0:
                lolos["ghunnah bertasydid", "\u0651" in g and y[j][2] in "نم"] += 1
            elif w == 1:
                lolos["qalqalah huruf qaf ta ba jim dal", y[j][2] in "قطبجد" and ("\u0652" in g or j > len(y) - 3)] += 1
            elif w == 3:
                lolos["iqlab bertanda mim kecil", bool(re.search("[\u06e2\u06ed\u06e8]", g))] += 1
            elif w == 2:
                lolos["ikhfa nun mati, tanwin, atau mim mati", bool(re.search("[\u064b-\u064d]", g) or (y[j][2] in "نم" and "\u0652" in g))] += 1
        # Tiga idgham yang ejaannya berbeda di sumber (27:22, 42:47, 72:16), diambil dari tanda baca Kemenag.
        for m in re.finditer("(ن\u0652|ا\u064d) ([يل][\u064b-\u0652]?\u0651)", t):
            i, j = (next(n for n, h in enumerate(y) if h[0] == m.start(v)) for v in (1, 2))
            if i not in warna and j not in warna:
                warna[i] = warna[j] = 4 if t[m.start(2)] == "ي" else 5
                lolos["ditambah: idgham menurut tanda Kemenag"] += 1
        # Lam-alif digambar menyatu, jadi keduanya satu warna.
        for j in list(warna):
            if y[j][2] == "ا" and j and y[j - 1][2] == "ل" and y[j - 1][1] == y[j][0]:
                warna.setdefault(j - 1, warna[j])
            # Huruf Kemenag juga menggambar mim-mim (مِمَّا) sebagai satu bentuk.
            if warna[j] == 0 and y[j][2] == "م" and j and y[j - 1][2] == "م" and y[j - 1][1] == y[j][0]:
                warna.setdefault(j - 1, 0)
        rentang = []
        for j in sorted(warna):
            p, q = y[j][0], y[j][1]
            if rentang and rentang[-1] == warna[j] and rentang[-2] == p:
                rentang[-2] = q
            else:
                rentang += [p, q, warna[j]]
        baru.append(rentang)
    tajwid.append(baru)
print("tajwid:", dict(jum))
print("pembanding:", dict(lolos))
print("perlu dilihat:", len(aneh))
for x in aneh:
    print("  ", *x)

for nama, isi in (("kata.json", {"d": daftar, "k": hasil}), ("tajwid.json", tajwid)):
    with open(os.path.join(OUT, nama), "w", encoding="utf8") as f:
        json.dump(isi, f, ensure_ascii=False, separators=(",", ":"))
