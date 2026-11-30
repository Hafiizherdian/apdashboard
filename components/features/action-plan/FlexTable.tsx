"use client";

import React from "react";

/** Pengaturan kolom satu tabel. Disimpan di editForm.tabelKustom[namaTabel]. */
export type TableConfig = {
  labels?: Record<string, string>;
  hidden?: string[];
  custom?: { id: string; label: string }[];
  /** Isi kolom tambahan, urutannya mengikuti urutan baris. */
  values?: (Record<string, string> | null | undefined)[];
};

export type FlexColumn = {
  key: string;
  label: string;
  minWidth?: number;
  /** Harus mengembalikan <td> */
  cell: (row: any, i: number) => React.ReactNode;
};

const th: React.CSSProperties = { border: "1px solid #93C47D", background: "#D9EAD3", padding: "4px 6px", fontSize: 13, fontWeight: 700, textAlign: "left" };
const td: React.CSSProperties = { border: "1px solid #000", padding: 0, fontSize: 13 };
const input: React.CSSProperties = { width: "100%", border: "none", outline: "none", background: "transparent", padding: "4px 8px", fontSize: 13 };
const xButton: React.CSSProperties = { border: "none", background: "transparent", color: "#B3261E", cursor: "pointer", fontWeight: 700, fontSize: 15, padding: "2px 6px" };
const chip: React.CSSProperties = { padding: "4px 10px", fontSize: 12, fontWeight: 600, background: "#D9EAD3", border: "1px solid #93C47D", borderRadius: 4, cursor: "pointer", color: "#000" };

export function useColumns(columns: FlexColumn[], config: TableConfig | undefined, onConfig: (next: TableConfig) => void) {
  const cfg = config ?? {};
  const hidden = cfg.hidden ?? [];
  const custom = cfg.custom ?? [];
  const label = (c: FlexColumn) => cfg.labels?.[c.key] ?? c.label;

  return {
    shown: columns.filter((c) => !hidden.includes(c.key)),
    removed: columns.filter((c) => hidden.includes(c.key)),
    custom,
    label,
    value: (row: number, id: string) => cfg.values?.[row]?.[id] ?? "",
    setValue: (row: number, id: string, v: string) => {
      const values = [...(cfg.values ?? [])];
      values[row] = { ...(values[row] ?? {}), [id]: v };
      onConfig({ ...cfg, values });
    },
    rename: (key: string, v: string) => onConfig({ ...cfg, labels: { ...cfg.labels, [key]: v } }),
    renameCustom: (id: string, v: string) => onConfig({ ...cfg, custom: custom.map((c) => (c.id === id ? { ...c, label: v } : c)) }),
    add: () => onConfig({ ...cfg, custom: [...custom, { id: `col-${Date.now()}`, label: "Kolom Baru" }] }),
    // Kolom bawaan hanya disembunyikan: datanya tetap ada dan bisa ditampilkan lagi.
    hide: (key: string) => onConfig({ ...cfg, hidden: [...hidden, key] }),
    restore: (key: string) => onConfig({ ...cfg, hidden: hidden.filter((k) => k !== key) }),
    removeCustom: (id: string) => {
      if (!window.confirm("Hapus kolom ini beserta isinya?")) return;
      onConfig({
        ...cfg,
        custom: custom.filter((c) => c.id !== id),
        values: cfg.values?.map((r) => {
          const next = { ...(r ?? {}) };
          delete next[id];
          return next;
        }),
      });
    },
  };
}

type Cols = ReturnType<typeof useColumns>;

function ColumnButtons({ cols, withAdd }: { cols: Cols; withAdd?: boolean }) {
  if (!withAdd && !cols.removed.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "6px 4px" }}>
      {withAdd && <button type="button" style={chip} onClick={cols.add}>+ Tambah Kolom</button>}
      {cols.removed.map((c) => (
        <button type="button" key={c.key} style={{ ...chip, background: "#fff" }} onClick={() => cols.restore(c.key)}>
          Tampilkan {cols.label(c)}
        </button>
      ))}
    </div>
  );
}

function HeaderCell({ value, onChange, onRemove, minWidth }: { value: string; onChange: (v: string) => void; onRemove: () => void; minWidth?: number }) {
  return (
    <th style={{ ...th, minWidth }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <input value={value} onChange={(e) => onChange(e.target.value)} style={{ ...input, fontWeight: 700, padding: 2 }} />
        <button type="button" title="Hapus kolom" aria-label="Hapus kolom" style={xButton} onClick={onRemove}>×</button>
      </div>
    </th>
  );
}

/** Tabel desktop dengan kolom yang bisa diganti nama, dihapus, dan ditambah. */
export function FlexTable({
  columns, rows, config, onConfig, onRemoveRow, total, numbered,
}: {
  columns: FlexColumn[];
  rows: any[];
  config?: TableConfig;
  onConfig: (next: TableConfig) => void;
  onRemoveRow: (i: number) => void;
  total?: { key: string; value: React.ReactNode; label?: string };
  /** Tampilkan kolom "No." di paling kiri */
  numbered?: boolean;
}) {
  const cols = useColumns(columns, config, onConfig);
  const totalAt = total ? cols.shown.findIndex((c) => c.key === total.key) : -1;

  return (
    <>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {numbered && <th style={{ ...th, width: 36 }}>No.</th>}
              {cols.shown.map((c) => (
                <HeaderCell key={c.key} minWidth={c.minWidth} value={cols.label(c)} onChange={(v) => cols.rename(c.key, v)} onRemove={() => cols.hide(c.key)} />
              ))}
              {cols.custom.map((c) => (
                <HeaderCell key={c.id} minWidth={120} value={c.label} onChange={(v) => cols.renameCustom(c.id, v)} onRemove={() => cols.removeCustom(c.id)} />
              ))}
              <th style={{ ...th, width: 28, textAlign: "center", padding: 0 }}>
                <button type="button" title="Tambah kolom" aria-label="Tambah kolom" onClick={cols.add} style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 700, fontSize: 18, color: "#000", padding: "2px 6px" }}>+</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.id ?? i}>
                {numbered && <td style={{ ...td, textAlign: "center" }}>{i + 1}</td>}
                {cols.shown.map((c) => (
                  <React.Fragment key={c.key}>{c.cell(row, i)}</React.Fragment>
                ))}
                {cols.custom.map((c) => (
                  <td key={c.id} style={td}>
                    <input value={cols.value(i, c.id)} onChange={(e) => cols.setValue(i, c.id, e.target.value)} style={input} />
                  </td>
                ))}
                <td style={{ ...td, width: 28, textAlign: "center" }}>
                  <button type="button" title="Hapus baris" style={xButton} onClick={() => onRemoveRow(i)}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
          {totalAt >= 0 && rows.length > 0 && (
            <tfoot>
              <tr>
                {totalAt + (numbered ? 1 : 0) > 0 && <td colSpan={totalAt + (numbered ? 1 : 0)} style={{ ...td, textAlign: "center", fontWeight: 700 }}>{total!.label ?? "Total"}</td>}
                <td style={{ ...td, textAlign: "right", fontWeight: 700, padding: "4px 8px" }}>{total!.value}</td>
                <td colSpan={cols.shown.length - totalAt + cols.custom.length} style={td} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <ColumnButtons cols={cols} />
    </>
  );
}

/** Pengatur kolom untuk tampilan HP (isi baris tetap memakai MobileCardList). */
export function MobileColumnEditor({ columns, config, onConfig }: { columns: FlexColumn[]; config?: TableConfig; onConfig: (next: TableConfig) => void }) {
  const cols = useColumns(columns, config, onConfig);
  const item = (key: string, value: string, onChange: (v: string) => void, onRemove: () => void) => (
    <div key={key} style={{ display: "flex", border: "1px solid #93C47D", borderRadius: 6, flex: "1 1 130px" }}>
      <input value={value} onChange={(e) => onChange(e.target.value)} style={{ ...input, fontSize: 12 }} />
      <button type="button" aria-label="Hapus kolom" style={xButton} onClick={onRemove}>×</button>
    </div>
  );
  return (
    <div style={{ marginBottom: 6 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {cols.shown.map((c) => item(c.key, cols.label(c), (v) => cols.rename(c.key, v), () => cols.hide(c.key)))}
        {cols.custom.map((c) => item(c.id, c.label, (v) => cols.renameCustom(c.id, v), () => cols.removeCustom(c.id)))}
      </div>
      <ColumnButtons cols={cols} withAdd />
    </div>
  );
}