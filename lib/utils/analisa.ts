// Tipe + rumus analisa. Aman dipakai di client maupun server.

export interface AnalisaItem {
  nama: string;
  mingguan: number[];
}

export interface AnalisaKategori {
  nama: string;
  budget: number;
  realisasi: number;
  mingguan: number[];
  items: AnalisaItem[];
}

export interface AnalisaData {
  noApFile: string | null;
  targetDos: number | null;
  realisasiDos: number | null;
  targetBks: number | null;
  targetRp: number | null;
  realisasiBks: number | null;
  realisasiRp: number | null;
  minggu: string[];
  kategori: AnalisaKategori[];
  peringatan: string[];
}

export interface AnalisaRecord extends AnalisaData {
  sourceFilename: string | null;
  updatedAt: string;
}

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** null kalau pembaginya kosong / nol, supaya UI menampilkan "-" */
export const bagi = (a: number | null, b: number | null): number | null =>
  a === null || b === null || b === 0 ? null : a / b;

export type StatusEfisiensi = "Efisien" | "Over Ratio" | null;

export function hitungBaris(
  budget: number,
  realisasi: number,
  d: Pick<AnalisaData, "targetBks" | "targetRp" | "realisasiBks" | "realisasiRp">
) {
  const ratioPengajuan = bagi(budget, d.targetRp);
  const ratioRealisasi = bagi(realisasi, d.realisasiRp);
  const status: StatusEfisiensi =
    ratioPengajuan === null || ratioRealisasi === null
      ? null
      : ratioRealisasi > ratioPengajuan + 1e-12
        ? "Over Ratio"
        : "Efisien";

  return {
    serapan: bagi(realisasi, budget),
    costPackPengajuan: bagi(budget, d.targetBks),
    costPackRealisasi: bagi(realisasi, d.realisasiBks),
    ratioPengajuan,
    ratioRealisasi,
    status,
  };
}

const beda = (a: number, b: number) => Math.abs(a - b) > 1;
const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

/** Peringatan kalau ringkasan, subtotal mingguan, dan item tidak cocok. Dipakai saat upload dan saat simpan. */
export function cekKonsistensi(d: Pick<AnalisaData, "minggu" | "kategori">): string[] {
  const hasil: string[] = [];
  for (const k of d.kategori) {
    const perItem = sum(d.minggu.map((_, i) => sum(k.items.map((it) => it.mingguan[i] ?? 0))));
    const subtotal = sum(k.mingguan);
    if (k.items.length && beda(subtotal, perItem))
      hasil.push(`${k.nama}: subtotal mingguan ${rp(subtotal)} tidak sama dengan jumlah itemnya ${rp(perItem)}.`);
    if (beda(subtotal, k.realisasi))
      hasil.push(`${k.nama}: realisasi di ringkasan ${rp(k.realisasi)} tidak sama dengan total mingguan ${rp(subtotal)}.`);
  }
  return hasil;
}

/** Validasi body dari client sebelum masuk database. null = tidak valid. */
export function bacaAnalisa(body: unknown): AnalisaData | null {
  const fail = () => {
    throw new Error("invalid");
  };
  const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : fail());
  const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) && v.length <= max ? v : fail());
  const str = (v: unknown) => (typeof v === "string" && v.length <= 200 ? v : fail());
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e13 ? v : fail());
  const opt = (v: unknown) => (v === null ? null : num(v));

  try {
    const d = obj(body);
    const minggu = list(d.minggu, 60).map(str);
    if (!minggu.length) fail();
    const weeks = (v: unknown) => {
      const values = list(v, 60).map(num);
      return values.length === minggu.length ? values : fail();
    };
    const kategori = list(d.kategori, 50).map((raw) => {
      const k = obj(raw);
      return {
        nama: str(k.nama),
        budget: num(k.budget),
        realisasi: num(k.realisasi),
        mingguan: weeks(k.mingguan),
        items: list(k.items, 200).map((i) => ({ nama: str(obj(i).nama), mingguan: weeks(obj(i).mingguan) })),
      };
    });
    if (!kategori.length) fail();

    return {
      noApFile: d.noApFile === null ? null : str(d.noApFile),
      targetDos: opt(d.targetDos),
      realisasiDos: opt(d.realisasiDos),
      targetBks: opt(d.targetBks),
      targetRp: opt(d.targetRp),
      realisasiBks: opt(d.realisasiBks),
      realisasiRp: opt(d.realisasiRp),
      minggu,
      kategori,
      peringatan: cekKonsistensi({ minggu, kategori }),
    };
  } catch {
    return null;
  }
}