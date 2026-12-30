import ExcelJS from "exceljs";
import { cekKonsistensi, sum, type AnalisaData, type AnalisaKategori } from "./analisa";

/** Error yang pesannya aman ditampilkan ke user (format file tidak sesuai). */
export class AnalisaFormatError extends Error {}

/** Nilai sel apa pun (formula, rich text, hyperlink) -> nilai polos */
function plain(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object" || v instanceof Date) return v;
  if ("result" in v) return plain(v.result as ExcelJS.CellValue);
  if ("richText" in v) return v.richText.map((r) => r.text).join("");
  if ("text" in v) return v.text;
  return null; // error sel, atau formula tanpa hasil
}

const text = (ws: ExcelJS.Worksheet, row: number, col: number): string =>
  String(plain(ws.getCell(row, col).value) ?? "").replace(/\s+/g, " ").trim();

function num(ws: ExcelJS.Worksheet, row: number, col: number): number | null {
  const v = plain(ws.getCell(row, col).value);
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  // teks format Indonesia: "Rp 1.234.567,5"
  const s = v.replace(/rp|\s/gi, "").replace(/\./g, "").replace(",", ".");
  if (s === "" || s === "-") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Cari baris berdasarkan label di kolom A (bukan nomor baris tetap) */
function findRow(ws: ExcelJS.Worksheet, pattern: RegExp, from = 1): number | null {
  for (let r = from; r <= ws.rowCount; r++) {
    if (pattern.test(text(ws, r, 1))) return r;
  }
  return null;
}

function findCol(ws: ExcelJS.Worksheet, row: number, pattern: RegExp): number | null {
  for (let c = 2; c <= ws.columnCount; c++) {
    if (pattern.test(text(ws, row, c))) return c;
  }
  return null;
}

const beda = (a: number, b: number) => Math.abs(a - b) > 1;
const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

export async function parseAnalisaBuffer(buffer: Buffer): Promise<AnalisaData> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  } catch {
    throw new AnalisaFormatError("File tidak bisa dibaca. Pastikan formatnya .xlsx.");
  }

  const ws = wb.worksheets.find((s) => findRow(s, /^kategori biaya/i) !== null);
  if (!ws) throw new AnalisaFormatError('Tabel "Kategori Biaya" tidak ditemukan di file.');

  const ringkasanHead = findRow(ws, /^kategori biaya/i)!;
  const budgetCol = findCol(ws, ringkasanHead, /^budget/i);
  const realisasiCol = findCol(ws, ringkasanHead, /^realisasi/i);
  const mingguHead = findRow(ws, /^item\s*\/\s*komponen/i);
  if (!budgetCol || !realisasiCol) throw new AnalisaFormatError('Kolom "Budget" / "Realisasi" tidak ditemukan.');
  if (!mingguHead) throw new AnalisaFormatError('Tabel "Item / Komponen Biaya" tidak ditemukan.');

  // ----- Ringkasan per kategori -----
  const kategori: AnalisaKategori[] = [];
  for (let r = ringkasanHead + 1; r <= ws.rowCount; r++) {
    const nama = text(ws, r, 1);
    if (!nama || /^total/i.test(nama)) break;
    kategori.push({
      nama,
      budget: num(ws, r, budgetCol) ?? 0,
      realisasi: num(ws, r, realisasiCol) ?? 0,
      mingguan: [],
      items: [],
    });
  }
  if (!kategori.length) throw new AnalisaFormatError("Tidak ada kategori biaya di tabel ringkasan.");

  // ----- Rincian per minggu -----
  const minggu: string[] = [];
  for (let c = 2; c <= ws.columnCount; c++) {
    const label = text(ws, mingguHead, c);
    if (!label || /^total/i.test(label)) break;
    minggu.push(label);
  }
  if (!minggu.length) throw new AnalisaFormatError("Kolom minggu (W..) tidak ditemukan.");

  const readWeeks = (r: number) => minggu.map((_, i) => num(ws, r, i + 2) ?? 0);
  const peringatan: string[] = [];
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  let current: AnalisaKategori | undefined;

  for (let r = mingguHead + 1; r <= ws.rowCount; r++) {
    const label = text(ws, r, 1);
    if (/^grand total/i.test(label)) break;
    if (!label) continue;

    const header = label.match(/^\d+\s*[.)]\s*(.+)$/); // "1. Biaya Promosi"
    if (header) {
      current = kategori.find((k) => key(k.nama) === key(header[1]));
      if (current) current.mingguan = readWeeks(r);
      else peringatan.push(`Kategori "${header[1]}" ada di rincian mingguan tapi tidak ada di ringkasan.`);
    } else if (current) {
      current.items.push({ nama: label.replace(/^[•\-*·]\s*/, ""), mingguan: readWeeks(r) });
    }
  }

  // ----- Cek konsistensi -----
  for (const k of kategori) {
    const perItem = minggu.map((_, i) => sum(k.items.map((it) => it.mingguan[i])));
    // baris kategori kosong tapi item terisi -> pakai jumlah item
    if (!k.mingguan.length || (sum(k.mingguan) === 0 && sum(perItem) !== 0)) k.mingguan = perItem;
  }
  peringatan.push(...cekKonsistensi({ minggu, kategori }));

  // ----- Angka di bagian atas -----
  const labelled = (pattern: RegExp) => {
    const r = findRow(ws, pattern);
    return r ? num(ws, r, 2) : null;
  };
  const objective = findRow(ws, /^objective program/i);
  const objTotal = objective ? findRow(ws, /^total$/i, objective + 1) : null;
  const noAp = findRow(ws, /^no\.?\s*ap$/i);

  const data: AnalisaData = {
    noApFile: noAp ? text(ws, noAp, 2) || null : null,
    targetDos: objTotal ? num(ws, objTotal, 2) : null,
    realisasiDos: objTotal ? num(ws, objTotal, 3) : null,
    targetBks: labelled(/^target penjualan \(bks\)/i),
    targetRp: labelled(/^target penjualan \(rp\)/i),
    realisasiBks: labelled(/^reali\w* penjualan \(bks\)/i), // toleran typo "Realiasi"
    realisasiRp: labelled(/^reali\w* penjualan \(rp\)/i),
    minggu,
    kategori,
    peringatan,
  };

  const wajib: [keyof AnalisaData, string][] = [
    ["targetBks", "Target Penjualan (bks)"],
    ["targetRp", "Target Penjualan (Rp)"],
    ["realisasiBks", "Realisasi penjualan (bks)"],
    ["realisasiRp", "Realisasi penjualan (Rp)"],
  ];
  for (const [field, label] of wajib) {
    if (data[field] === null) peringatan.push(`"${label}" kosong atau tidak ditemukan.`);
  }

  const totalBudget = labelled(/^total budget/i);
  if (totalBudget !== null && beda(totalBudget, sum(kategori.map((k) => k.budget))))
    peringatan.push(`TOTAL BUDGET ${rp(totalBudget)} tidak sama dengan jumlah kategori.`);
  const totalRealisasi = labelled(/^total realisasi/i);
  if (totalRealisasi !== null && beda(totalRealisasi, sum(kategori.map((k) => k.realisasi))))
    peringatan.push(`TOTAL REALISASI ${rp(totalRealisasi)} tidak sama dengan jumlah kategori.`);

  return data;
}