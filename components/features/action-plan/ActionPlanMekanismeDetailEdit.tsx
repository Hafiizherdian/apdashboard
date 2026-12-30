"use client";

import React, { useState } from "react";
import { formatAngka, parseAngka, toNumber, isPlainColumn, isCurrencyColumn } from "@/lib/utils/formatAngka";
import {
  getCardColumns,
  type MekanismeSheet,
  type MekanismeSubProgram,
} from "@/components/features/action-plan/ActionPlanMekanismeDetail";

const C = {
  yellow: "#FFFF99",
  green: "#D9EAD3",
  greenBorder: "#93C47D",
  blackBar: "#000000",
  border: "#000000",
  text: "#000000",
  white: "#FFFFFF",
  totalRow: "#D9D9D9",
  red: "#B3261E",
};

const cellBase: React.CSSProperties = {
  border: `1px solid ${C.border}`,
  padding: 0,
  fontSize: 13,
  verticalAlign: "middle",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  border: "none",
  outline: "none",
  background: "transparent",
  padding: "4px 8px",
  fontSize: 13,
};

const mobileInputStyle: React.CSSProperties = {
  width: "100%",
  border: "1px solid #ccc",
  borderRadius: 8,
  padding: "9px 10px",
  minHeight: 44,
  fontSize: 16, // < 16px membuat iOS auto-zoom saat fokus
  outline: "none",
  background: "#fff",
};

// ============================================================
// Helper kolom: header, semua baris, dan total harus selalu sejajar
// ============================================================
type Cell = MekanismeSubProgram["rows"][number][number];

function getColCount(sub: MekanismeSubProgram): number {
  return Math.max(sub.headerKolom.length, sub.totalRow?.length ?? 0, ...sub.rows.map((r) => r.length), 1);
}

function padTo<T>(arr: T[], length: number, fill: T): T[] {
  return Array.from({ length }, (_, i) => arr[i] ?? fill);
}

/** Terapkan satu operasi kolom ke header, baris, dan total sekaligus. */
function mapColumns(sub: MekanismeSubProgram, op: <T>(arr: T[], fill: T) => T[]): MekanismeSubProgram {
  const n = getColCount(sub);
  return {
    ...sub,
    headerKolom: op(padTo(sub.headerKolom, n, ""), ""),
    rows: sub.rows.map((r) => op(padTo(r, n, null as Cell), null as Cell)),
    totalRow: sub.totalRow?.length ? op(padTo(sub.totalRow, n, null as any), null as any) : sub.totalRow,
  };
}

const insertColumn = (sub: MekanismeSubProgram, at: number) =>
  mapColumns(sub, <T,>(arr: T[], fill: T) => [...arr.slice(0, at), fill, ...arr.slice(at)]);

const removeColumn = (sub: MekanismeSubProgram, at: number) =>
  mapColumns(sub, <T,>(arr: T[]) => arr.filter((_, i) => i !== at));

const moveColumn = (sub: MekanismeSubProgram, from: number, to: number) =>
  mapColumns(sub, <T,>(arr: T[]) => {
    const next = [...arr];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  });

function columnHasData(sub: MekanismeSubProgram, col: number): boolean {
  return [...sub.rows, sub.totalRow ?? []].some((r) => String(r[col] ?? "").trim() !== "");
}

function SectionBar({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: C.blackBar, color: C.white, fontWeight: 700, padding: "6px 10px", fontSize: 13, letterSpacing: 0.3 }}>
      {children}
    </div>
  );
}

const tapButton: React.CSSProperties = {
  minHeight: 44,
  border: `1px solid ${C.border}`,
  borderRadius: 8,
  background: C.white,
  color: C.text,
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
  touchAction: "manipulation",
};

function AddRowButton({ onClick, label = "+ Tambah Baris" }: { onClick: () => void; label?: string }) {
  return (
    <div style={{ padding: "6px 4px" }}>
      <button
        type="button"
        onClick={onClick}
        style={{ padding: "4px 12px", fontSize: 12, fontWeight: 600, background: C.green, border: `1px solid ${C.greenBorder}`, borderRadius: 4, cursor: "pointer", color: C.text }}
      >
        {label}
      </button>
    </div>
  );
}

/** Tombol kecil di atas header: geser kiri/kanan, sisipkan, hapus kolom. */
function ColumnToolbar({
  index,
  colCount,
  onInsert,
  onRemove,
  onMove,
}: {
  index: number;
  colCount: number;
  onInsert: (at: number) => void;
  onRemove: (col: number) => void;
  onMove: (from: number, to: number) => void;
}) {
  const button = (label: string, title: string, onClick: () => void, disabled = false, color: string = C.text) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      style={{
        border: "none",
        background: "transparent",
        color,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.3 : 1,
        fontWeight: 700,
        fontSize: 14,
        padding: "2px 6px",
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ display: "flex", justifyContent: "center", gap: 2 }}>
      {button("‹", "Geser kolom ke kiri", () => onMove(index, index - 1), index === 0)}
      {button("›", "Geser kolom ke kanan", () => onMove(index, index + 1), index === colCount - 1)}
      {button("+", "Sisipkan kolom di kanan", () => onInsert(index + 1))}
      {button("×", "Hapus kolom", () => onRemove(index), colCount <= 1, C.red)}
    </div>
  );
}

/** Input khusus kolom currency: prefix "Rp", tampilan diformat, input hanya menyimpan digit mentah. */
function CurrencyCellInput({
  value,
  onChange,
  formatRupiah,
  bold,
  mobile,
}: {
  value: string | number | null;
  onChange: (v: string) => void;
  formatRupiah?: (v: number) => string;
  bold?: boolean;
  mobile?: boolean;
}) {
  const numeric = Number(value) || 0;
  // formatRupiah biasanya mengembalikan "Rp 1.000.000" — buang prefix "Rp" karena sudah ditampilkan terpisah.
  const display = formatRupiah ? formatRupiah(numeric).replace(/^Rp\s?/, "") : String(value ?? "");

  return (
    <div
      style={
        mobile
          ? { display: "flex", alignItems: "center", border: "1px solid #ccc", borderRadius: 8, padding: "0 10px", minHeight: 44, background: "#fff" }
          : { display: "flex", alignItems: "center", padding: "0 8px" }
      }
    >
      <span style={{ fontSize: 13, whiteSpace: "nowrap", marginRight: 6, color: mobile ? "#666" : undefined }}>Rp</span>
      <input
        type="text"
        inputMode="numeric"
        value={display}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
        style={{
          flex: 1,
          minWidth: 0,
          width: "100%",
          border: "none",
          outline: "none",
          background: "transparent",
          padding: mobile ? "9px 0" : "4px 0",
          fontSize: mobile ? 16 : 13,
          textAlign: "right",
          fontWeight: bold ? 700 : 400,
        }}
      />
    </div>
  );
}

/** Input kolom biasa: tampil dengan pemisah ribuan, diketik dan disimpan sebagai angka. */
function NumberCellInput({
  value,
  onChange,
  plain,
  style,
  numeric,
  multiline,
}: {
  value: Cell;
  onChange: (v: Cell) => void;
  plain?: boolean;
  style: React.CSSProperties;
  numeric?: boolean;
  multiline?: boolean;
}) {
  // draft dipakai selama fokus supaya koma desimal yang sedang diketik tidak hilang
  const [draft, setDraft] = useState<string | null>(null);
  const raw = String(value ?? "");
  const shown = plain || raw === "" ? raw : formatAngka(value);

  const props = {
    value: draft ?? shown,
    onFocus: () => setDraft(shown),
    onBlur: () => setDraft(null),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDraft(e.target.value);
      onChange(plain ? e.target.value : parseAngka(e.target.value));
    },
  };

  if (multiline) {
    const lines = Math.max(1, Math.ceil((draft ?? shown).length / 32));
    return <textarea {...props} rows={lines} style={{ ...style, display: "block", resize: "vertical", fontFamily: "inherit" }} />;
  }
  return <input {...props} inputMode={numeric ? "decimal" : undefined} style={style} />;
}

type ColumnActions = {
  onInsertColumn: (at: number) => void;
  onRemoveColumn: (col: number) => void;
  onMoveColumn: (from: number, to: number) => void;
};

// ============================================================
// MOBILE: atur kolom (bisa dilipat) + kartu per baris + kartu total
// ============================================================
const isFilled = (v: unknown) => String(v ?? "").trim() !== "";

/** Kolom angka = semua isinya angka. Dipakai untuk keyboard angka & layout 2 kolom. */
function isNumericColumn(rows: Cell[][], col: number): boolean {
  const filled = rows.map((r) => r[col]).filter(isFilled);
  return filled.length > 0 && filled.every((v) => toNumber(v) !== null);
}

function MobileField({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label style={{ display: "block", minWidth: 0, gridColumn: wide ? "1 / -1" : undefined }}>
      <span style={{ display: "block", fontSize: 11, color: "#555", fontWeight: 700, marginBottom: 3 }}>{label}</span>
      {children}
    </label>
  );
}

const fieldGrid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, padding: 10 };

function MobileHeaderEditor({
  headerKolom,
  colCount,
  onChangeHeader,
  onInsertColumn,
  onRemoveColumn,
  onMoveColumn,
}: {
  headerKolom: string[];
  colCount: number;
  onChangeHeader: (colIdx: number, value: string) => void;
} & ColumnActions) {
  const [open, setOpen] = useState(false);
  const action = (symbol: string, title: string, onClick: () => void, disabled = false, color = C.text) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      style={{ ...tapButton, minHeight: 38, flex: 1, fontSize: 16, color, opacity: disabled ? 0.3 : 1 }}
    >
      {symbol}
    </button>
  );

  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...tapButton, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 12px" }}>
        <span>Atur kolom ({colCount})</span>
        <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 10, marginTop: 6, border: `1px solid ${C.border}`, borderRadius: 8, background: "#FAFAFA" }}>
          {Array.from({ length: colCount }).map((_, i) => (
            <div key={i}>
              <MobileField label={`Kolom ${i + 1}`}>
                <input value={headerKolom[i] ?? ""} onChange={(e) => onChangeHeader(i, e.target.value)} style={mobileInputStyle} placeholder="Nama kolom" />
              </MobileField>
              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                {action("↑", "Naikkan kolom", () => onMoveColumn(i, i - 1), i === 0)}
                {action("↓", "Turunkan kolom", () => onMoveColumn(i, i + 1), i === colCount - 1)}
                {action("+", "Sisipkan kolom di bawahnya", () => onInsertColumn(i + 1))}
                {action("×", "Hapus kolom", () => onRemoveColumn(i), colCount <= 1, C.red)}
              </div>
            </div>
          ))}
          <button type="button" onClick={() => onInsertColumn(colCount)} style={{ ...tapButton, background: C.green }}>
            + Tambah Kolom
          </button>
        </div>
      )}
    </div>
  );
}

function MobileRowCards({
  rows,
  colCount,
  headerKolom,
  currencyCols,
  onChangeCell,
  onRemoveRow,
  onAddRow,
  formatRupiah,
}: {
  rows: (string | number | null)[][];
  colCount: number;
  headerKolom: string[];
  currencyCols: boolean[];
  onChangeCell: (rowIdx: number, colIdx: number, value: Cell) => void;
  onRemoveRow: (rowIdx: number) => void;
  onAddRow: () => void;
  formatRupiah?: (v: number) => string;
}) {
  // tabel pendek langsung terbuka, tabel panjang diringkas supaya gampang dicari
  const [open, setOpen] = useState<boolean[]>(() => rows.map(() => rows.length <= 2));
  const { no, title } = getCardColumns(headerKolom, rows, colCount);
  const numericCols = Array.from({ length: colCount }, (_, i) => currencyCols[i] || isNumericColumn(rows, i));

  const toggle = (ri: number) => setOpen((prev) => { const next = [...prev]; next[ri] = !next[ri]; return next; });

  const remove = (ri: number) => {
    if (rows[ri].some(isFilled) && !window.confirm(`Hapus baris ${ri + 1} beserta isinya?`)) return;
    setOpen((prev) => rows.map((_, i) => !!prev[i]).filter((_, i) => i !== ri));
    onRemoveRow(ri);
  };

  const add = () => {
    setOpen((prev) => [...rows.map((_, i) => !!prev[i]), true]);
    onAddRow();
  };

  /** Ringkasan saat kartu tertutup: angka rupiah terakhir (biasanya totalnya). */
  const summary = (row: Cell[]) => {
    for (let ci = colCount - 1; ci >= 0; ci--) {
      const n = toNumber(row[ci]);
      if (currencyCols[ci] && n !== null) return formatRupiah ? formatRupiah(n) : formatAngka(n);
    }
    return null;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {!rows.length && <div style={{ padding: 12, fontSize: 13, color: "#888", textAlign: "center" }}>Belum ada baris.</div>}
      {rows.map((row, ri) => {
        const isOpen = !!open[ri];
        const sum = summary(row);
        return (
          <div key={ri} style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflow: "hidden", background: "#fff" }}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(ri)}
              style={{ width: "100%", minHeight: 48, display: "flex", alignItems: "center", gap: 8, background: C.green, border: "none", padding: "6px 10px", textAlign: "left", color: C.text, cursor: "pointer" }}
            >
              <span style={{ flexShrink: 0, minWidth: 24, height: 24, borderRadius: 12, background: C.blackBar, color: C.white, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {no >= 0 && isFilled(row[no]) ? String(row[no]) : ri + 1}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {title >= 0 && isFilled(row[title]) ? String(row[title]) : `Baris ${ri + 1}`}
                </span>
                {!isOpen && sum && <span style={{ display: "block", fontSize: 12, color: "#444" }}>{sum}</span>}
              </span>
              <span aria-hidden style={{ fontSize: 11 }}>{isOpen ? "▲" : "▼"}</span>
            </button>
            {isOpen && (
              <div style={{ borderTop: `1px solid ${C.border}` }}>
                <div style={fieldGrid}>
                  {Array.from({ length: colCount }).map((_, ci) => (
                    <MobileField key={ci} label={headerKolom[ci] || `Kolom ${ci + 1}`} wide={!numericCols[ci] && !isPlainColumn(headerKolom[ci])}>
                      {currencyCols[ci] ? (
                        <CurrencyCellInput value={row[ci] ?? ""} onChange={(v) => onChangeCell(ri, ci, v)} formatRupiah={formatRupiah} mobile />
                      ) : (
                        <NumberCellInput
                          value={row[ci]}
                          onChange={(v) => onChangeCell(ri, ci, v)}
                          plain={isPlainColumn(headerKolom[ci])}
                          numeric={numericCols[ci]}
                          multiline={!numericCols[ci] && !isPlainColumn(headerKolom[ci])}
                          style={mobileInputStyle}
                        />
                      )}
                    </MobileField>
                  ))}
                </div>
                <div style={{ padding: "0 10px 10px", textAlign: "right" }}>
                  <button type="button" onClick={() => remove(ri)} style={{ ...tapButton, minHeight: 38, color: C.red, padding: "0 14px" }}>
                    Hapus baris
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <button type="button" onClick={add} style={{ ...tapButton, background: C.green }}>
        + Tambah Baris
      </button>
    </div>
  );
}

function MobileTotalCard({
  totalRow,
  colCount,
  headerKolom,
  currencyCols,
  onChangeTotal,
  formatRupiah,
}: {
  totalRow: (string | number | null)[];
  colCount: number;
  headerKolom: string[];
  currencyCols: boolean[];
  onChangeTotal: (colIdx: number, value: Cell) => void;
  formatRupiah?: (v: number) => string;
}) {
  if (!totalRow.length) return null;
  return (
    <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflow: "hidden", background: C.yellow }}>
      <div style={{ padding: "8px 10px", fontSize: 13, fontWeight: 700, borderBottom: `1px solid ${C.border}` }}>TOTAL</div>
      <div style={fieldGrid}>
        {Array.from({ length: colCount }).map((_, ci) => (
          <MobileField key={ci} label={headerKolom[ci] || `Kolom ${ci + 1}`} wide={currencyCols[ci]}>
            {currencyCols[ci] ? (
              <CurrencyCellInput value={totalRow[ci] ?? ""} onChange={(v) => onChangeTotal(ci, v)} formatRupiah={formatRupiah} bold mobile />
            ) : (
              <NumberCellInput
                value={totalRow[ci]}
                onChange={(v) => onChangeTotal(ci, v)}
                plain={isPlainColumn(headerKolom[ci])}
                style={{ ...mobileInputStyle, fontWeight: 700 }}
              />
            )}
          </MobileField>
        ))}
      </div>
    </div>
  );
}

/** Satu tabel mini editable untuk satu sub-program. */
function EditableMiniTable({
  sub,
  onChangeCell,
  onChangeHeader,
  onChangeTotal,
  onAddRow,
  onRemoveRow,
  onInsertColumn,
  onRemoveColumn,
  onMoveColumn,
  formatRupiah,
  isMobile,
}: {
  sub: MekanismeSubProgram;
  onChangeCell: (rowIdx: number, colIdx: number, value: Cell) => void;
  onChangeHeader: (colIdx: number, value: string) => void;
  onChangeTotal: (colIdx: number, value: Cell) => void;
  onAddRow: () => void;
  onRemoveRow: (rowIdx: number) => void;
  formatRupiah?: (v: number) => string;
  isMobile?: boolean;
} & ColumnActions) {
  const colCount = getColCount(sub);
  const currencyCols = Array.from({ length: colCount }).map((_, i) => isCurrencyColumn(sub.headerKolom[i]));
  const columnActions = { onInsertColumn, onRemoveColumn, onMoveColumn };

  if (isMobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "8px 0" }}>
        <MobileHeaderEditor headerKolom={sub.headerKolom} colCount={colCount} onChangeHeader={onChangeHeader} {...columnActions} />
        <MobileRowCards
          rows={sub.rows}
          colCount={colCount}
          headerKolom={sub.headerKolom}
          currencyCols={currencyCols}
          onChangeCell={onChangeCell}
          onRemoveRow={onRemoveRow}
          onAddRow={onAddRow}
          formatRupiah={formatRupiah}
        />
        {sub.totalRow && sub.totalRow.length > 0 && (
          <MobileTotalCard
            totalRow={sub.totalRow}
            colCount={colCount}
            headerKolom={sub.headerKolom}
            currencyCols={currencyCols}
            onChangeTotal={onChangeTotal}
            formatRupiah={formatRupiah}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {Array.from({ length: colCount }).map((_, i) => (
                <th key={i} style={{ ...cellBase, background: C.green, borderColor: C.greenBorder, fontWeight: 700, minWidth: 110 }}>
                  <ColumnToolbar index={i} colCount={colCount} onInsert={onInsertColumn} onRemove={onRemoveColumn} onMove={onMoveColumn} />
                  <input
                    value={sub.headerKolom[i] ?? ""}
                    onChange={(e) => onChangeHeader(i, e.target.value)}
                    style={{ ...inputStyle, fontWeight: 700 }}
                    placeholder="Nama kolom"
                  />
                </th>
              ))}
              <th style={{ ...cellBase, background: C.green, borderColor: C.greenBorder, width: 28, textAlign: "center" }}>
                <button type="button" title="Tambah kolom" aria-label="Tambah kolom" onClick={() => onInsertColumn(colCount)} style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 700, fontSize: 18, color: "#000", padding: "2px 6px" }}>+</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {sub.rows.map((row, ri) => (
              <tr key={ri}>
                {Array.from({ length: colCount }).map((_, ci) => (
                  <td key={ci} style={cellBase}>
                    {currencyCols[ci] ? (
                      <CurrencyCellInput
                        value={row[ci] ?? ""}
                        onChange={(v) => onChangeCell(ri, ci, v)}
                        formatRupiah={formatRupiah}
                      />
                    ) : (
                      <NumberCellInput
                        value={row[ci]}
                        onChange={(v) => onChangeCell(ri, ci, v)}
                        plain={isPlainColumn(sub.headerKolom[ci])}
                        style={inputStyle}
                      />
                    )}
                  </td>
                ))}
                <td style={{ ...cellBase, width: 28, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => onRemoveRow(ri)}
                    title="Hapus baris"
                    style={{ border: "none", background: "transparent", color: C.red, cursor: "pointer", fontWeight: 700, fontSize: 15, padding: "4px 6px" }}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {sub.totalRow && sub.totalRow.length > 0 && (
            <tfoot>
              <tr>
                {Array.from({ length: colCount }).map((_, ci) => (
                  <td key={ci} style={{ ...cellBase, background: ci === 0 ? C.totalRow : C.yellow, fontWeight: 700 }}>
                    {currencyCols[ci] ? (
                      <CurrencyCellInput
                        value={sub.totalRow?.[ci] ?? ""}
                        onChange={(v) => onChangeTotal(ci, v)}
                        formatRupiah={formatRupiah}
                        bold
                      />
                    ) : (
                      <NumberCellInput
                        value={sub.totalRow?.[ci] ?? null}
                        onChange={(v) => onChangeTotal(ci, v)}
                        plain={isPlainColumn(sub.headerKolom[ci])}
                        style={{ ...inputStyle, fontWeight: 700 }}
                      />
                    )}
                  </td>
                ))}
                <td style={{ ...cellBase, background: C.totalRow, width: 28 }} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <AddRowButton onClick={onAddRow} />
    </div>
  );
}

/** Daftar note editable, satu baris per note + tombol tambah/hapus. */
function EditableNotesList({
  notes,
  onChangeNote,
  onAddNote,
  onRemoveNote,
  isMobile,
}: {
  notes: string[];
  onChangeNote: (idx: number, value: string) => void;
  onAddNote: () => void;
  onRemoveNote: (idx: number) => void;
  isMobile?: boolean;
}) {
  return (
    <div style={{ padding: isMobile ? "4px 0" : "8px 8px 4px", fontSize: isMobile ? 13 : 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 4 }}>Note :</div>
      {notes.map((n, i) => (
        <div key={i} style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", gap: isMobile ? 6 : 4, marginBottom: isMobile ? 8 : 4 }}>
          <span style={{ width: 18, paddingTop: isMobile ? 13 : 0 }}>{i + 1}.</span>
          {isMobile ? (
            <textarea
              value={n}
              onChange={(e) => onChangeNote(i, e.target.value)}
              rows={Math.max(1, Math.ceil(n.length / 28))}
              style={{ ...mobileInputStyle, flex: 1, minWidth: 0, resize: "vertical", fontFamily: "inherit" }}
            />
          ) : (
            <input
              value={n}
              onChange={(e) => onChangeNote(i, e.target.value)}
              style={{ flex: 1, border: `1px dotted ${C.border}`, outline: "none", padding: "3px 6px", fontSize: 12 }}
            />
          )}
          <button
            type="button"
            aria-label="Hapus note"
            onClick={() => onRemoveNote(i)}
            style={
              isMobile
                ? { ...tapButton, width: 44, flexShrink: 0, color: C.red, fontSize: 16 }
                : { border: "none", background: "transparent", color: C.red, cursor: "pointer", fontWeight: 700 }
            }
          >
            ×
          </button>
        </div>
      ))}
      {isMobile ? (
        <button type="button" onClick={onAddNote} style={{ ...tapButton, width: "100%" }}>
          + Tambah Note
        </button>
      ) : (
        <AddRowButton onClick={onAddNote} label="+ Tambah Note" />
      )}
    </div>
  );
}

/**
 * Versi EDITABLE dari detail sheet ke-2 ("MEKANISME PROGRAM").
 * Dipakai di halaman Entri (mode edit), berbeda dari ActionPlanMekanismeDetail
 * yang read-only (dipakai di halaman View/Detail).
 *
 * Baris DAN kolom bisa ditambah/dihapus; kolom juga bisa digeser.
 *
 * `formatRupiah` opsional: kalau diisi, kolom yang headernya mengandung kata kunci
 * currency (lihat CURRENCY_HEADER_KEYWORDS) dirender sebagai input bergaya Rupiah.
 *
 * `isMobile` opsional: kalau true, tiap sub-program direflow jadi card per-baris
 * (kolom dinamis tetap didukung — label field diambil dari headerKolom).
 */
export default function ActionPlanMekanismeDetailEdit({
  detail,
  onChange,
  formatRupiah,
  isMobile = false,
}: {
  detail: MekanismeSheet | null | undefined;
  onChange: (next: MekanismeSheet) => void;
  formatRupiah?: (v: number) => string;
  isMobile?: boolean;
}) {
  if (!detail || !detail.subPrograms) {
    return (
      <div style={{ padding: 12, fontSize: 13, color: "#888" }}>
        Tidak ada detail mekanisme program (sheet ke-2 tidak ditemukan atau kosong).
      </div>
    );
  }

  const updateSub = (subIdx: number, updater: (sub: MekanismeSubProgram) => MekanismeSubProgram) => {
    const nextSubPrograms = detail.subPrograms.map((s, i) => (i === subIdx ? updater(s) : s));
    onChange({ ...detail, subPrograms: nextSubPrograms });
  };

  return (
    <div style={{ background: C.white, fontFamily: "Calibri, Arial, sans-serif", color: C.text }}>
      {detail.subPrograms.map((sub, si) => (
        <div key={si} style={{ marginBottom: 12 }}>
          <SectionBar>
            <input
              value={sub.judul}
              onChange={(e) => updateSub(si, (s) => ({ ...s, judul: e.target.value }))}
              style={{ ...inputStyle, color: C.white, fontWeight: 700, fontSize: isMobile ? 16 : 13 }}
            />
          </SectionBar>

          <EditableMiniTable
            sub={sub}
            formatRupiah={formatRupiah}
            isMobile={isMobile}
            onChangeCell={(ri, ci, v) =>
              updateSub(si, (s) => {
                const rows = s.rows.map((r, i) => {
                  if (i !== ri) return r;
                  const next = [...r];
                  next[ci] = v;
                  return next;
                });
                return { ...s, rows };
              })
            }
            onChangeHeader={(ci, v) =>
              updateSub(si, (s) => {
                const headerKolom = padTo(s.headerKolom, getColCount(s), "");
                headerKolom[ci] = v;
                return { ...s, headerKolom };
              })
            }
            onChangeTotal={(ci, v) =>
              updateSub(si, (s) => {
                const totalRow = [...(s.totalRow ?? [])];
                totalRow[ci] = v;
                return { ...s, totalRow };
              })
            }
            onAddRow={() =>
              updateSub(si, (s) => ({
                ...s,
                rows: [...s.rows, new Array(getColCount(s)).fill(null)],
              }))
            }
            onRemoveRow={(ri) =>
              updateSub(si, (s) => ({ ...s, rows: s.rows.filter((_, i) => i !== ri) }))
            }
            onInsertColumn={(at) => updateSub(si, (s) => insertColumn(s, at))}
            onMoveColumn={(from, to) => updateSub(si, (s) => moveColumn(s, from, to))}
            onRemoveColumn={(col) => {
              const name = sub.headerKolom[col] || `Kolom ${col + 1}`;
              if (columnHasData(sub, col) && !window.confirm(`Hapus "${name}" beserta isinya?`)) return;
              updateSub(si, (s) => removeColumn(s, col));
            }}
          />

          <EditableNotesList
            notes={sub.notes}
            isMobile={isMobile}
            onChangeNote={(ni, v) =>
              updateSub(si, (s) => {
                const notes = [...s.notes];
                notes[ni] = v;
                return { ...s, notes };
              })
            }
            onAddNote={() => updateSub(si, (s) => ({ ...s, notes: [...s.notes, ""] }))}
            onRemoveNote={(ni) => updateSub(si, (s) => ({ ...s, notes: s.notes.filter((_, i) => i !== ni) }))}
          />
        </div>
      ))}
    </div>
  );
}