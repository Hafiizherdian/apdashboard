"use client";

import React, { useEffect, useState } from "react";
import { formatAngka, toNumber, isPlainColumn, isCurrencyColumn } from "@/lib/utils/formatAngka";

const C = {
  yellow: "#FFFF99",
  green: "#D9EAD3",
  greenBorder: "#93C47D",
  blackBar: "#000000",
  border: "#000000",
  text: "#000000",
  white: "#FFFFFF",
  totalRow: "#D9D9D9",
};

const cellBase: React.CSSProperties = {
  border: `1px solid ${C.border}`,
  padding: "4px 8px",
  fontSize: 13,
  verticalAlign: "middle",
};

export interface MekanismeSubProgram {
  nomor: number | null;
  judul: string;
  tipe: "POSM" | "TRIAL_TASTE" | "TARGET_SALES" | "LAINNYA";
  headerKolom: string[];
  rows: (string | number | null)[][];
  totalRow?: (string | number | null)[] | null;
  notes: string[];
}

export interface MekanismeSheet {
  judulSheet?: string;
  noActionPlanRef?: string;
  deskripsi?: string;
  subPrograms: MekanismeSubProgram[];
}

function SectionBar({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        background: C.blackBar,
        color: C.white,
        fontWeight: 700,
        padding: "6px 10px",
        fontSize: 13,
        letterSpacing: 0.3,
      }}
    >
      {children}
    </div>
  );
}

/** Sama dengan breakpoint mobile di DataAP / EntriAP (< 1024px). */
function useIsNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 1023px)");
    const update = () => setNarrow(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);
  return narrow;
}

const isFilled = (cell: unknown) => String(cell ?? "").trim() !== "";

/** Pilih kolom nomor (jadi badge) dan kolom teks pertama (jadi judul kartu). */
export function getCardColumns(headerKolom: string[], rows: (string | number | null)[][], colCount: number) {
  const no = Array.from({ length: colCount }, (_, i) => i).find((i) => /^\s*(no\b|no\.|nomor)/i.test(headerKolom[i] ?? "")) ?? -1;
  const title =
    Array.from({ length: colCount }, (_, i) => i).find(
      (i) => i !== no && !isPlainColumn(headerKolom[i]) && rows.some((r) => isFilled(r[i]) && toNumber(r[i]) === null)
    ) ?? -1;
  return { no, title };
}

/** Tampilan HP: satu baris tabel = satu kartu, tanpa scroll ke samping. */
function MobileViewCards({
  sub,
  renderCell,
}: {
  sub: MekanismeSubProgram;
  renderCell: (cell: string | number | null, ci: number) => React.ReactNode;
}) {
  const colCount = Math.max(sub.headerKolom.length, sub.totalRow?.length ?? 0, ...sub.rows.map((r) => r.length), 1);
  const cols = Array.from({ length: colCount }, (_, i) => i);
  const { no, title } = getCardColumns(sub.headerKolom, sub.rows, colCount);
  const label = (ci: number) => sub.headerKolom[ci] || `Kolom ${ci + 1}`;

  const field = (row: (string | number | null)[], ci: number, last: boolean) => (
    <div key={ci} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "7px 12px", borderBottom: last ? "none" : "1px solid rgba(0,0,0,0.1)" }}>
      <span style={{ fontSize: 12, color: "#555", flex: "0 1 45%" }}>{label(ci)}</span>
      <span style={{ fontSize: 14, fontWeight: 600, textAlign: "right", minWidth: 0, overflowWrap: "anywhere" }}>{renderCell(row[ci] ?? null, ci)}</span>
    </div>
  );

  // total: hanya kolom yang terisi; teks "Total" dipakai sebagai judul
  const totalRow = sub.totalRow ?? [];
  const totalLabel = cols.find((ci) => isFilled(totalRow[ci]) && toNumber(totalRow[ci]) === null) ?? -1;
  const totalFields = cols.filter((ci) => ci !== totalLabel && isFilled(totalRow[ci]));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "8px 0" }}>
      {sub.rows.map((row, ri) => {
        const fields = cols.filter((ci) => ci !== no && ci !== title);
        return (
          <div key={ri} style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: C.green, padding: "8px 12px", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ flexShrink: 0, minWidth: 22, height: 22, borderRadius: 11, background: C.blackBar, color: C.white, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {no >= 0 && isFilled(row[no]) ? String(row[no]) : ri + 1}
              </span>
              <span style={{ fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>
                {title >= 0 && isFilled(row[title]) ? String(row[title]) : `Baris ${ri + 1}`}
              </span>
            </div>
            {fields.map((ci, i) => field(row, ci, i === fields.length - 1))}
          </div>
        );
      })}
      {totalRow.length > 0 && (
        <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflow: "hidden", background: C.yellow }}>
          <div style={{ padding: "8px 12px", fontSize: 13, fontWeight: 700, borderBottom: `1px solid ${C.border}` }}>
            {totalLabel >= 0 ? String(totalRow[totalLabel]) : "TOTAL"}
          </div>
          {totalFields.map((ci, i) => field(totalRow, ci, i === totalFields.length - 1))}
        </div>
      )}
    </div>
  );
}

/** Render satu tabel mini generik: header apapun kolomnya, rows apapun isinya. */
function GenericMiniTable({
  sub,
  formatRupiah,
  isMobile,
}: {
  sub: MekanismeSubProgram;
  formatRupiah?: (v: number) => string;
  isMobile?: boolean;
}) {
  if (!sub.headerKolom.length && !sub.rows.length) {
    return <div style={{ padding: 8, fontSize: 13, color: "#888" }}>Tidak ada data tabel.</div>;
  }

  const currencyCols = sub.headerKolom.map((h) => isCurrencyColumn(h));

  const renderCell = (cell: string | number | null, ci: number) => {
    const n = toNumber(cell);
    if (formatRupiah && currencyCols[ci] && n !== null) return formatRupiah(n);
    if (isPlainColumn(sub.headerKolom[ci])) return cell === null || cell === "" ? "-" : String(cell);
    return formatAngka(cell);
  };

  if (isMobile) return <MobileViewCards sub={sub} renderCell={renderCell} />;

  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      {sub.headerKolom.length > 0 && (
        <thead>
          <tr>
            {sub.headerKolom.map((h, i) => (
              <th
                key={i}
                style={{
                  ...cellBase,
                  background: C.green,
                  borderColor: C.greenBorder,
                  fontWeight: 700,
                  textAlign: i === 0 ? "center" : "left",
                }}
              >
                {h || "-"}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {sub.rows.map((row, ri) => (
          <tr key={ri}>
            {row.map((cell, ci) => (
              <td
                key={ci}
                style={{
                  ...cellBase,
                  textAlign: toNumber(cell) !== null ? "right" : ci === 0 ? "center" : "left",
                }}
              >
                {renderCell(cell, ci)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {sub.totalRow && sub.totalRow.length > 0 && (
        <tfoot>
          <tr>
            {sub.totalRow.map((cell, ci) => (
              <td
                key={ci}
                style={{
                  ...cellBase,
                  background: ci === 0 ? C.totalRow : C.yellow,
                  fontWeight: 700,
                  textAlign: toNumber(cell) !== null ? "right" : ci === 0 ? "center" : "left",
                }}
              >
                {renderCell(cell, ci)}
              </td>
            ))}
          </tr>
        </tfoot>
      )}
    </table>
  );
}

/** Render daftar catatan "Note :" sebagai list bernomor. */
function NotesList({ notes, isMobile }: { notes: string[]; isMobile?: boolean }) {
  if (!notes.length) return null;
  return (
    <div style={{ padding: "8px 8px 4px", fontSize: isMobile ? 13 : 12, lineHeight: isMobile ? 1.5 : undefined, color: "#555" }}>
      <div style={{ fontWeight: 700, marginBottom: 2 }}>Note :</div>
      <ol style={{ margin: 0, padding: "0 0 0 18px", listStyleType: "decimal" }}>
        {notes.map((n, i) => (
          <li key={i} style={{ marginBottom: 2 }}>
            {n}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Komponen read-only untuk menampilkan detail sheet ke-2 ("MEKANISME PROGRAM")
 * hasil parse Excel. Bentuk tabelnya generik — mengikuti apapun kolom/jumlah
 * sub-program yang terbaca dari file, tanpa asumsi struktur tetap.
 *
 * `formatRupiah` opsional: kalau diisi, kolom yang headernya mengandung kata kunci
 * currency (lihat CURRENCY_HEADER_KEYWORDS) akan diformat sebagai Rupiah.
 *
 * `isMobile` opsional: kalau tidak diisi, dideteksi sendiri dari lebar layar.
 */
export default function ActionPlanMekanismeDetail({
  detail,
  formatRupiah,
  isMobile,
}: {
  detail: MekanismeSheet | null | undefined;
  formatRupiah?: (v: number) => string;
  isMobile?: boolean;
}) {
  const narrow = useIsNarrow();
  const mobile = isMobile ?? narrow;

  if (!detail || !detail.subPrograms?.length) {
    return (
      <div style={{ padding: 12, fontSize: 13, color: "#888" }}>
        Tidak ada detail mekanisme program (sheet ke-2 tidak ditemukan atau kosong).
      </div>
    );
  }

  return (
    <div style={{ background: C.white, fontFamily: "Calibri, Arial, sans-serif", color: C.text }}>
      {(detail.judulSheet || detail.noActionPlanRef || detail.deskripsi) && (
        <div style={{ padding: "8px 10px", borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
          {detail.judulSheet && <div style={{ fontWeight: 700 }}>{detail.judulSheet}</div>}
          {detail.noActionPlanRef && <div>{detail.noActionPlanRef}</div>}
          {detail.deskripsi && <div style={{ marginTop: 4, color: "#555" }}>{detail.deskripsi}</div>}
        </div>
      )}

      {detail.subPrograms.map((sub, i) => (
        <div key={i} style={{ marginBottom: 12 }}>
          <SectionBar>
            {sub.nomor !== null ? `${sub.nomor}. ` : ""}
            {sub.judul || "(Tanpa judul)"}
          </SectionBar>
          <GenericMiniTable sub={sub} formatRupiah={formatRupiah} isMobile={mobile} />
          <NotesList notes={sub.notes} isMobile={mobile} />
        </div>
      ))}
    </div>
  );
}