/**
 * Daftar instrumen populer untuk pencarian cepat. Saham di luar daftar ini tetap bisa dicari
 * (pencarian langsung ke data pasar) atau diketik kodenya.
 */
export const IDX_STOCKS: [string, string][] = [
  ["BBCA", "Bank Central Asia"], ["BBRI", "Bank Rakyat Indonesia"], ["BMRI", "Bank Mandiri"], ["BBNI", "Bank Negara Indonesia"],
  ["BRIS", "Bank Syariah Indonesia"], ["BBTN", "Bank Tabungan Negara"], ["ARTO", "Bank Jago"], ["BNGA", "Bank CIMB Niaga"],
  ["BDMN", "Bank Danamon"], ["BJBR", "Bank BJB"], ["BJTM", "Bank Jatim"], ["MEGA", "Bank Mega"], ["PNBN", "Bank Panin"],
  ["TLKM", "Telkom Indonesia"], ["ISAT", "Indosat Ooredoo Hutchison"], ["EXCL", "XLSmart Telecom"], ["TOWR", "Sarana Menara Nusantara"],
  ["TBIG", "Tower Bersama"], ["MTEL", "Dayamitra Telekomunikasi"], ["ASII", "Astra International"], ["UNTR", "United Tractors"],
  ["AUTO", "Astra Otoparts"], ["UNVR", "Unilever Indonesia"], ["ICBP", "Indofood CBP"], ["INDF", "Indofood Sukses Makmur"],
  ["MYOR", "Mayora Indah"], ["KLBF", "Kalbe Farma"], ["SIDO", "Sido Muncul"], ["HMSP", "HM Sampoerna"], ["GGRM", "Gudang Garam"],
  ["CPIN", "Charoen Pokphand"], ["JPFA", "Japfa Comfeed"], ["ULTJ", "Ultrajaya"], ["ROTI", "Nippon Indosari (Sari Roti)"],
  ["AMRT", "Sumber Alfaria Trijaya (Alfamart)"], ["MIDI", "Midi Utama (Alfamidi)"], ["ACES", "Aspirasi Hidup Indonesia"],
  ["MAPI", "Mitra Adiperkasa"], ["MAPA", "Map Aktif Adiperkasa"], ["ERAA", "Erajaya Swasembada"], ["LPPF", "Matahari Department Store"],
  ["GOTO", "GoTo Gojek Tokopedia"], ["BUKA", "Bukalapak"], ["EMTK", "Elang Mahkota Teknologi"], ["SCMA", "Surya Citra Media"],
  ["MNCN", "Media Nusantara Citra"], ["ADRO", "Alamtri Resources (Adaro)"], ["AADI", "Adaro Andalan Indonesia"], ["PTBA", "Bukit Asam"],
  ["ITMG", "Indo Tambangraya Megah"], ["HRUM", "Harum Energy"], ["INDY", "Indika Energy"], ["BUMI", "Bumi Resources"],
  ["ANTM", "Aneka Tambang"], ["INCO", "Vale Indonesia"], ["MDKA", "Merdeka Copper Gold"], ["MBMA", "Merdeka Battery Materials"],
  ["NCKL", "Trimegah Bangun Persada"], ["TINS", "Timah"], ["AMMN", "Amman Mineral"], ["BRMS", "Bumi Resources Minerals"],
  ["PGAS", "Perusahaan Gas Negara"], ["MEDC", "Medco Energi"], ["AKRA", "AKR Corporindo"], ["PGEO", "Pertamina Geothermal"],
  ["ESSA", "ESSA Industries"], ["ELSA", "Elnusa"], ["BREN", "Barito Renewables"], ["TPIA", "Chandra Asri"], ["BRPT", "Barito Pacific"],
  ["CUAN", "Petrindo Jaya Kreasi"], ["SMGR", "Semen Indonesia"], ["INTP", "Indocement"], ["JSMR", "Jasa Marga"], ["WIKA", "Wijaya Karya"],
  ["PTPP", "PP (Persero)"], ["ADHI", "Adhi Karya"], ["BSDE", "Bumi Serpong Damai"], ["CTRA", "Ciputra Development"], ["PWON", "Pakuwon Jati"],
  ["SMRA", "Summarecon Agung"], ["ASRI", "Alam Sutera"], ["LSIP", "PP London Sumatra"], ["AALI", "Astra Agro Lestari"], ["DSNG", "Dharma Satya Nusantara"],
  ["TAPG", "Triputra Agro Persada"], ["SSMS", "Sawit Sumbermas"], ["MIKA", "Mitra Keluarga"], ["HEAL", "Medikaloka Hermina"], ["SILO", "Siloam Hospitals"],
  ["PRDA", "Prodia Widyahusada"], ["SRTG", "Saratoga Investama"], ["INKP", "Indah Kiat Pulp & Paper"], ["TKIM", "Pabrik Kertas Tjiwi Kimia"],
  ["BELI", "Global Digital Niaga (Blibli)"], ["DCII", "DCI Indonesia"], ["WIFI", "Solusi Sinergi Digital"], ["PANI", "Pantai Indah Kapuk Dua"],
  ["BBYB", "Bank Neo Commerce"], ["AGRO", "Bank Raya"], ["SMDR", "Samudera Indonesia"], ["ASSA", "Adi Sarana Armada"], ["BIRD", "Blue Bird"],
  ["GIAA", "Garuda Indonesia"], ["PNLF", "Panin Financial"], ["ADMF", "Adira Finance"], ["BFIN", "BFI Finance"], ["SMSM", "Selamat Sempurna"],
];

/** Kripto populer: [id CoinGecko, nama]. */
export const CRYPTOS: [string, string][] = [
  ["bitcoin", "Bitcoin (BTC)"], ["ethereum", "Ethereum (ETH)"], ["tether", "Tether (USDT)"], ["binancecoin", "BNB"], ["solana", "Solana (SOL)"],
  ["ripple", "XRP"], ["usd-coin", "USD Coin (USDC)"], ["dogecoin", "Dogecoin (DOGE)"], ["cardano", "Cardano (ADA)"], ["tron", "TRON (TRX)"],
  ["avalanche-2", "Avalanche (AVAX)"], ["chainlink", "Chainlink (LINK)"], ["polkadot", "Polkadot (DOT)"], ["the-open-network", "Toncoin (TON)"],
  ["shiba-inu", "Shiba Inu (SHIB)"], ["litecoin", "Litecoin (LTC)"], ["pepe", "Pepe (PEPE)"], ["near", "NEAR Protocol"], ["sui", "Sui (SUI)"],
];

/** Pilihan cepat emas & reksa dana (nama saja; reksa dana dinilai manual). */
export const GOLD_TYPES = ["Emas Antam", "Emas UBS", "Emas Galeri 24", "Tabungan emas Pegadaian", "Emas digital (aplikasi)", "Perhiasan emas"];
export const FUND_TYPES = ["Reksa dana pasar uang", "Reksa dana pendapatan tetap", "Reksa dana campuran", "Reksa dana saham", "Reksa dana syariah", "Reksa dana indeks"]
export const BOND_TYPES = ["ORI (Obligasi Negara Ritel)", "SBR (Savings Bond Ritel)", "Sukuk Ritel (SR)", "Sukuk Tabungan (ST)", "Obligasi korporasi"];;
