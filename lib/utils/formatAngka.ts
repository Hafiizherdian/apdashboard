type Value = string | number | null | undefined;

const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 });

/**
 * Angka dari number atau string angka polos ("1500", "12.5").
 * Teks lain (termasuk "007" atau "1.500" yang ambigu) menghasilkan null supaya tidak diubah.
 */
export function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!/^-?(0|[1-9]\d*)(\.\d+)?$/.test(s)) return null;
  if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) return null;
  return Number(s);
}

/** 1500 -> "1.500", 12.5 -> "12,5". Teks dikembalikan apa adanya, kosong jadi "-". */
export function formatAngka(v: Value): string {
  if (v === null || v === undefined || v === "") return "-";
  const n = toNumber(v);
  return n === null ? String(v) : angka.format(n);
}

/** Ketikan gaya Indonesia ("1.500,5") -> number. Selain angka tetap string. */
export function parseAngka(text: string): string | number {
  const s = text.trim();
  if (!/^-?([1-9]\d{0,2}(\.\d{3})+|0|[1-9]\d*)(,\d+)?$/.test(s)) return text;
  return Number(s.replace(/\./g, "").replace(",", "."));
}

/** Kolom seperti No / Tahun / Kode tidak boleh diberi pemisah ribuan. */
export function isPlainColumn(header: string | undefined): boolean {
  return /^\s*(no\b|nomor|tahun|kode|telp|hp\b)/i.test(header ?? "");
}

/** Dipakai bersama oleh mode view dan edit supaya kolom Rupiah selalu sama. */
export function isCurrencyColumn(header: string | undefined): boolean {
  const h = (header ?? "").toLowerCase();
  if (/harga|biaya|nominal|imbalan|budget|\brp\b/.test(h)) return true;
  if (/qty|jumlah|volume|bks|pcs/.test(h)) return false;
  return /penjualan|estimasi total/.test(h);
}