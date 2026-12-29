"use client";

/**
 * Printer thermal langsung dari peramban. Tiga jalur:
 * - "serial": Web Serial, untuk printer Bluetooth klasik (SPP) yang sudah dipasangkan di pengaturan HP/tablet,
 *   seperti RPP02N (Moka). Chrome Android 138+, Chrome/Edge laptop. Izinnya diingat peramban.
 * - "ble": Web Bluetooth, untuk printer BLE. Chrome/Edge Android dan laptop. Dipilih ulang setelah halaman dimuat ulang.
 * - "rawbt": aplikasi RawBT di Android, cadangan bila peramban tidak bisa.
 * Safari/iPhone tidak punya ketiganya.
 */
type Char = { uuid: string; properties: { write: boolean; writeWithoutResponse: boolean }; writeValueWithResponse?: (v: BufferSource) => Promise<void>; writeValueWithoutResponse?: (v: BufferSource) => Promise<void>; writeValue: (v: BufferSource) => Promise<void> };
type Service = { getCharacteristics: () => Promise<Char[]> };
type Device = { name?: string; gatt?: { connected: boolean; connect: () => Promise<{ getPrimaryServices: () => Promise<Service[]> }> }; addEventListener: (e: string, f: () => void) => void };
type Bt = { requestDevice: (o: unknown) => Promise<Device> };

// Layanan BLE yang dipakai printer thermal umum (Panda, Iware, EPPOS, GOOJPRT, MTP, Xprinter, dll).
const SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
];

// Saluran cetak yang sudah diketahui. Printer dua mode punya saluran lain yang bisa ditulisi tapi bukan untuk mencetak.
const PRINT_CHARS = [
  "0000ff02-0000-1000-8000-00805f9b34fb",
  "00002af1-0000-1000-8000-00805f9b34fb",
  "49535343-8841-43f4-a8d4-ecbe34729bb3",
  "bef8d6c9-9c21-4c9e-b632-bd58c1009f9f",
  "0000ffe1-0000-1000-8000-00805f9b34fb",
  "0000ae01-0000-1000-8000-00805f9b34fb",
  "6e400002-b5a3-f393-e0a9-e50e24dcca9e",
];

let device: Device | null = null;
let channel: Char | null = null;

const bt = (): Bt | undefined => (typeof navigator === "undefined" ? undefined : (navigator as unknown as { bluetooth?: Bt }).bluetooth);
export const btSupported = () => !!bt();
export const btName = () => (device ? device.name || "Printer" : null);
export const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
export const isIos = () => typeof navigator !== "undefined" && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const named = (name: string, message: string) => Object.assign(new Error(message), { name });
const limit = <T,>(job: Promise<T>, ms: number) => {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([job, new Promise<T>((_, no) => { t = setTimeout(() => no(named("NetworkError", "Printer terlalu lama merespons.")), ms); })]).finally(() => clearTimeout(t));
};

async function open(d: Device): Promise<Char> {
  const gatt = d.gatt;
  if (!gatt) throw new Error("Printer ini tidak bisa dihubungi.");
  // Sambungan pertama ke printer murah sering gagal, jadi dicoba dua kali.
  const server = await limit(gatt.connect(), 10000).catch(async () => { await wait(600); return limit(gatt.connect(), 10000); });
  const found: Char[] = [];
  for (const s of await limit(server.getPrimaryServices(), 10000)) {
    for (const c of await s.getCharacteristics()) if (c.properties.write || c.properties.writeWithoutResponse) found.push(c);
  }
  const best = PRINT_CHARS.map((u) => found.find((c) => c.uuid === u)).find(Boolean) ?? found[0];
  if (!best) throw new Error("Printer tersambung, tapi tidak menerima perintah cetak lewat cara ini. Coba cara lain di bawah.");
  return best;
}

/** Pilih printer (harus dari ketukan tombol). Mengembalikan namanya. */
export async function btConnect(): Promise<string> {
  const b = bt();
  if (!b) throw new Error("Peramban ini belum mendukung printer Bluetooth.");
  const d = await b.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
  channel = await open(d);
  device = d;
  d.addEventListener("gattserverdisconnected", () => {
    channel = null;
  });
  return d.name || "Printer";
}

export async function btPrint(data: Uint8Array): Promise<void> {
  if (!device) await btConnect();
  if (!channel || !device?.gatt?.connected) channel = await open(device!);
  const c = channel;
  // Dikirim sedikit-sedikit: memori printer murah kecil, bila terlalu cepat hurufnya hilang.
  for (let i = 0; i < data.length; i += 100) {
    const part = data.slice(i, i + 100);
    if (c.properties.write && c.writeValueWithResponse) await c.writeValueWithResponse(part);
    else if (c.writeValueWithoutResponse) {
      await c.writeValueWithoutResponse(part);
      await new Promise((r) => setTimeout(r, 25));
    } else await c.writeValue(part);
  }
}

// ---------------------------------------------------------------------------
// Printer yang sudah dipasangkan di pengaturan Bluetooth (klasik / SPP) lewat Web Serial.
const SPP = "00001101-0000-1000-8000-00805f9b34fb";
type Port = { open: (o: { baudRate: number }) => Promise<void>; close: () => Promise<void>; forget?: () => Promise<void>; writable: WritableStream<Uint8Array> | null };
type Serial = { requestPort: (o?: unknown) => Promise<Port>; getPorts: () => Promise<Port[]> };
const serial = (): Serial | undefined => (typeof navigator === "undefined" ? undefined : (navigator as unknown as { serial?: Serial }).serial);
export const serialSupported = () => !!serial();

/** Pilih printer dari daftar yang sudah dipasangkan (harus dari ketukan tombol). Pilihan lama dilupakan supaya hanya ada satu. */
export async function serialPick(): Promise<void> {
  const s = serial();
  if (!s) throw new Error("Peramban ini belum bisa. Perbarui Chrome dulu, atau pakai aplikasi RawBT.");
  const port = await s.requestPort(isAndroid() ? { filters: [{ bluetoothServiceClassId: SPP }] } : undefined);
  for (const p of await s.getPorts()) if (p !== port) await p.forget?.().catch(() => {});
}
export const serialReady = async () => !!(await serial()?.getPorts().catch(() => []))?.length;

export async function serialPrint(data: Uint8Array): Promise<void> {
  const port = (await serial()?.getPorts())?.[0];
  if (!port) throw named("NoPrinter", "Pilih printernya dulu.");
  const dial = () => limit(port.open({ baudRate: 9600 }), 12000);
  if (!port.writable) await dial().catch(async () => { await wait(800); await dial(); });
  try {
    const w = port.writable!.getWriter();
    try {
      // Potongan besar: kalau kiriman tersendat, gambar logo jadi bergaris.
      for (let i = 0; i < data.length; i += 1024) await limit(w.write(data.slice(i, i + 1024)), 10000);
    } finally {
      w.releaseLock();
    }
    // Beri waktu sampai semua terkirim sebelum sambungan ditutup, supaya ujung nota tidak terpotong.
    await wait(600 + data.length / 10);
  } finally {
    // Ditutup setiap kali: printer bisa dipakai HP lain dan tidak tersangkut kalau dimatikan.
    await port.close().catch(() => {});
  }
}

/** Kalimat yang dimengerti pengguna untuk kesalahan Bluetooth. null = pengguna menutup daftar printer. */
export function btError(e: unknown): string | null {
  const name = (e as { name?: string })?.name;
  if (name === "NotFoundError") return null;
  if (name === "NetworkError" || name === "InvalidStateError") return "Printer tidak merespons. Pastikan printernya menyala, dekat, dan tidak sedang dipakai aplikasi atau HP lain (misalnya aplikasi Moka).";
  if (name === "SecurityError" || name === "NotAllowedError") return "Izin Bluetooth ditolak. Izinkan Bluetooth / perangkat di sekitar untuk peramban ini, lalu coba lagi.";
  return (e as Error)?.message || "Belum berhasil mencetak. Coba lagi.";
}

/** Android: kirim ke aplikasi RawBT. Bila belum terpasang, Chrome membuka Play Store. */
export function rawbtPrint(data: Uint8Array) {
  let s = "";
  data.forEach((x) => (s += String.fromCharCode(x)));
  window.location.href = `intent:base64,${btoa(s)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}
