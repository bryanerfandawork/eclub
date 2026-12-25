"use client";

/**
 * Printer thermal Bluetooth langsung dari peramban (Web Bluetooth).
 * Jalan di Chrome/Edge Android, Windows, Mac. Tidak ada di Safari/iPhone dan Firefox.
 * Hanya printer yang punya Bluetooth Low Energy (BLE); printer Bluetooth lama lewat aplikasi RawBT (Android).
 */
type Char = { properties: { write: boolean; writeWithoutResponse: boolean }; writeValueWithResponse?: (v: BufferSource) => Promise<void>; writeValueWithoutResponse?: (v: BufferSource) => Promise<void>; writeValue: (v: BufferSource) => Promise<void> };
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

let device: Device | null = null;
let channel: Char | null = null;

const bt = (): Bt | undefined => (typeof navigator === "undefined" ? undefined : (navigator as unknown as { bluetooth?: Bt }).bluetooth);
export const btSupported = () => !!bt();
export const btName = () => (device ? device.name || "Printer" : null);
export const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
export const isIos = () => typeof navigator !== "undefined" && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

async function open(d: Device): Promise<Char> {
  if (!d.gatt) throw new Error("Printer ini tidak bisa dihubungi.");
  const server = await d.gatt.connect();
  for (const s of await server.getPrimaryServices()) {
    for (const c of await s.getCharacteristics()) if (c.properties.write || c.properties.writeWithoutResponse) return c;
  }
  throw new Error("Printer tersambung, tapi tidak menerima perintah cetak. Coba lewat aplikasi RawBT.");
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

/** Kalimat yang dimengerti pengguna untuk kesalahan Bluetooth. null = pengguna menutup daftar printer. */
export function btError(e: unknown): string | null {
  const name = (e as { name?: string })?.name;
  if (name === "NotFoundError") return null;
  if (name === "NetworkError") return "Printer tidak merespons. Pastikan printernya menyala, dekat, dan tidak sedang dipakai HP lain.";
  if (name === "SecurityError" || name === "NotAllowedError") return "Izin Bluetooth ditolak. Izinkan Bluetooth / perangkat di sekitar untuk peramban ini, lalu coba lagi.";
  return (e as Error)?.message || "Belum berhasil mencetak. Coba lagi.";
}

/** Android: kirim ke aplikasi RawBT (untuk printer Bluetooth lama). */
export function rawbtPrint(data: Uint8Array) {
  let s = "";
  data.forEach((x) => (s += String.fromCharCode(x)));
  window.location.href = `rawbt:base64,${btoa(s)}`;
}
