'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { tk, Theme, FONT_MONO } from '@/components/layout/share';

type Align = 'left' | 'center' | 'right';

export interface TableColumn<T> {
  key: string;
  label: string;
  align?: Align;
  /** Kolom ini akan "menempel" saat tabel di-scroll horizontal (mis. kolom Produk) */
  isSticky?: boolean;
  /** Opsional. Kalau kosong, dihitung otomatis dari lebar kolom sticky sebelumnya */
  stickyLeft?: number | string;
  /** Lebar kolom sticky, kalau beda dari `width` biasa */
  stickyWidth?: number | string;
  /** @deprecated pakai align: 'right' */
  numeric?: boolean;
  sortable?: boolean;
  width?: number | string;
  render?: (row: T, index: number) => React.ReactNode;
  /** Kalau diisi, kolom ini akan dapat baris TOTAL di footer tabel */
  footer?: (rows: T[]) => React.ReactNode;
}

interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  theme: Theme;
  rowKey: (row: T, index: number) => string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onRowClick?: (row: T, index: number) => void;
  title?: string;
  badge?: React.ReactNode;
  emptyMessage?: string;
  minWidth?: number;
  /** Kalau diisi, body tabel jadi scrollable (vertikal) dengan header yang tetap menempel di atas */
  maxHeight?: number | string;
  loading?: boolean;
  loadingMessage?: string;
  /** Tampilkan baris TOTAL kalau ada kolom dengan `footer`. Default true. */
  showFooter?: boolean;
  /** true = render sebagai card mandiri (border+shadow+header). false (default) = polos, cocok dipasang di dalam CardBox */
  bordered?: boolean;
}

// Warna header sama di light & dark, jadi teksnya dibuat tetap gelap
const HEAD_BG = '#D9EAD3';
const HEAD_TEXT = '#18181b';
const HEAD_ACCENT = '#3730a3';

const SKELETON_ROWS = 5;
const JUSTIFY: Record<Align, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };

const toCss = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);

export function Table<T>({
  columns, data, theme, rowKey, sortBy, sortOrder, onSort, onRowClick,
  title, badge, emptyMessage = 'Tidak ada data yang cocok.', minWidth, maxHeight,
  loading = false, loadingMessage = 'Memuat data…', showFooter = true, bordered = false,
}: TableProps<T>) {
  const t = tk[theme];
  // id unik per instance untuk scope CSS
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const root = `tbl-${uid}`;
  const cell = `tblc-${uid}`;

  const getAlign = (col: TableColumn<T>): Align => col.align ?? (col.numeric ? 'right' : 'left');

  // Posisi & lebar kolom sticky. Offset kiri diakumulasi otomatis.
  const sticky = new Map<string, { left: string; width?: string }>();
  const offsets: string[] = [];
  let lastStickyKey: string | null = null;
  for (const col of columns) {
    if (!col.isSticky) continue;
    const rawWidth = col.stickyWidth ?? col.width;
    const width = rawWidth === undefined ? undefined : toCss(rawWidth);
    const auto = offsets.length ? `calc(${offsets.join(' + ')})` : '0px';
    sticky.set(col.key, { left: col.stickyLeft !== undefined ? toCss(col.stickyLeft) : auto, width });
    if (width) offsets.push(width);
    lastStickyKey = col.key;
  }

  const sizeStyle = (col: TableColumn<T>): React.CSSProperties => {
    const s = sticky.get(col.key);
    if (s) return { left: s.left, width: s.width, minWidth: s.width, maxWidth: s.width };
    return { width: col.width };
  };

  const cellClass = (col: TableColumn<T>) =>
    [cell, sticky.has(col.key) && 'is-sticky', col.key === lastStickyKey && 'is-edge']
      .filter(Boolean)
      .join(' ');

  const hasFooter = showFooter && columns.some(c => c.footer) && !loading && data.length > 0;

  // Background sticky selalu dilapis di atas cardbg supaya isi di belakangnya tidak tembus.
  const layer = (color: string) => `linear-gradient(${color}, ${color})`;

  const css = `
    .${root} .${cell} { padding: 10px 14px; border-bottom: 1px solid ${t.border}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .${root} th.${cell} { position: sticky; top: 0; z-index: 2; padding: 0; background: ${HEAD_BG}; }
    .${root} td.${cell}.is-sticky { position: sticky; z-index: 1; background: ${t.cardbg}; }
    .${root} th.${cell}.is-sticky { z-index: 3; }
    .${root} .${cell}.is-edge { box-shadow: 1px 0 0 ${t.border}; }
    .${root} tr.is-alt td.${cell} { background-image: ${layer(t.tableAlt)}; }
    .${root} tr.is-row:hover td.${cell} { background-image: ${layer(t.rowHover)}; }
    .${root} tr.is-clickable { cursor: pointer; }
    .${root} tr.is-clickable:focus-visible { outline: 2px solid ${t.blue.text}; outline-offset: -2px; }
    .${root} tfoot td.${cell} { position: sticky; bottom: 0; z-index: 2; background: ${layer(t.tableHead)}, ${t.cardbg}; border-top: 2px solid ${t.borderInput}; border-bottom: 0; }
    .${root} tfoot td.${cell}.is-sticky { z-index: 3; background: ${layer(t.tableHead)}, ${t.cardbg}; }
    .${root} .tbl-sort:hover { background: rgba(0,0,0,0.06); }
    .${root} .tbl-sort:focus-visible { outline: 2px solid ${HEAD_ACCENT}; outline-offset: -2px; }
    .${root} .tbl-skeleton { display: block; height: 10px; border-radius: 4px; background: ${t.border}; animation: pulse-${uid} 1.2s ease-in-out infinite; }
    @keyframes pulse-${uid} { 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) { .${root} .tbl-skeleton { animation: none; } }
  `;

  const headerStyle = (align: Align): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 4, justifyContent: JUSTIFY[align],
    width: '100%', minHeight: 36, padding: '0 14px',
    font: 'inherit', color: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit',
  });

  const stateStyle: React.CSSProperties = {
    padding: '48px 10px', textAlign: 'center', fontSize: 12, color: t.textMuted, fontFamily: FONT_MONO,
  };

  return (
    <div
      className={root}
      style={bordered
        ? { background: t.cardbg, border: `1px solid ${t.borderCard}`, borderRadius: 13, boxShadow: t.shadowCard, overflow: 'hidden' }
        : { overflow: 'hidden' }}
    >
      <style>{css}</style>

      {(title || badge) && (
        <div style={{
          padding: bordered ? '10px 16px' : '0 0 10px',
          borderBottom: bordered ? `1px solid ${t.border}` : 'none',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
          background: bordered ? t.tableHead : 'transparent',
        }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: t.textMuted, fontFamily: FONT_MONO, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {title}
          </span>
          {typeof badge === 'string' ? (
            <span style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textSub, padding: '2px 9px', borderRadius: 12, border: `1px solid ${t.border}` }}>
              {badge}
            </span>
          ) : badge}
        </div>
      )}

      <div style={{ overflow: 'auto', maxHeight }}>
        <table
          aria-label={title}
          aria-busy={loading}
          style={{ width: '100%', minWidth, borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left', fontSize: 12 }}
        >
          <thead>
            <tr>
              {columns.map(col => {
                const align = getAlign(col);
                const canSort = !!onSort && col.sortable !== false;
                const isSorted = canSort && sortBy === col.key;
                const Icon = !isSorted ? ArrowUpDown : sortOrder === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={cellClass(col)}
                    aria-sort={isSorted ? (sortOrder === 'asc' ? 'ascending' : 'descending') : undefined}
                    style={{
                      ...sizeStyle(col),
                      fontSize: 10, fontWeight: 700, fontFamily: FONT_MONO,
                      textTransform: 'uppercase', letterSpacing: '0.07em',
                      color: HEAD_TEXT, userSelect: 'none',
                    }}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        className="tbl-sort"
                        onClick={() => onSort?.(col.key)}
                        style={{ ...headerStyle(align), border: 0, cursor: 'pointer' }}
                      >
                        {col.label}
                        <Icon
                          size={11}
                          aria-hidden
                          color={isSorted ? HEAD_ACCENT : undefined}
                          style={{ opacity: isSorted ? 1 : 0.45, flexShrink: 0 }}
                        />
                      </button>
                    ) : (
                      <div style={headerStyle(align)}>{col.label}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {loading ? (
              Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <tr key={i}>
                  {columns.map((col, c) => (
                    <td key={col.key} className={cellClass(col)} style={sizeStyle(col)}>
                      <span className="tbl-skeleton" role={i === 0 && c === 0 ? 'status' : undefined} aria-label={i === 0 && c === 0 ? loadingMessage : undefined} />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={stateStyle}>{emptyMessage}</td>
              </tr>
            ) : data.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                className={['is-row', idx % 2 === 1 && 'is-alt', onRowClick && 'is-clickable'].filter(Boolean).join(' ')}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(row, idx) : undefined}
                onKeyDown={onRowClick ? e => {
                  // abaikan keydown dari tombol/input di dalam sel
                  if (e.target !== e.currentTarget) return;
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  onRowClick(row, idx);
                } : undefined}
              >
                {columns.map(col => {
                  const align = getAlign(col);
                  const value = (row as unknown as Record<string, unknown>)[col.key];
                  const isEmpty = value === undefined || value === null || value === '';
                  return (
                    <td
                      key={col.key}
                      className={cellClass(col)}
                      title={!col.render && !isEmpty ? String(value) : undefined}
                      style={{
                        ...sizeStyle(col),
                        textAlign: align,
                        color: t.textSub,
                        fontFamily: align === 'right' ? FONT_MONO : undefined,
                        fontVariantNumeric: align === 'right' ? 'tabular-nums' : undefined,
                      }}
                    >
                      {col.render
                        ? col.render(row, idx)
                        : isEmpty ? <span style={{ color: t.textMuted }}>—</span> : String(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          {hasFooter && (
            <tfoot>
              <tr>
                {columns.map(col => (
                  <td
                    key={col.key}
                    className={cellClass(col)}
                    style={{
                      ...sizeStyle(col),
                      textAlign: getAlign(col), color: t.text,
                      fontFamily: FONT_MONO, fontSize: 11, fontWeight: 800, fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {col.footer?.(data)}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

export default Table;