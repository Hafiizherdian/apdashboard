"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Upload, Trash2, AlertTriangle } from "lucide-react";
import { tk, Theme, Spinner, ConfirmModal, FONT_MONO } from "@/components/layout/share";
import { bagi, hitungBaris, sum, type AnalisaKategori, type AnalisaRecord, type StatusEfisiensi } from "@/lib/utils/analisa";

const HEAD_BG = "#D9EAD3";
const HEAD_TEXT = "#18181b";
// baris TOTAL: teks tetap gelap supaya terbaca di mode gelap juga
const TOTAL_STYLE = { fontWeight: 700, background: "#FFFF99", color: "#18181b" };

const angka = (n: number | null, digits = 0) =>
  n === null ? "-" : n.toLocaleString("id-ID", { maximumFractionDigits: digits });
const rupiah = (n: number | null) => (n === null ? "-" : `Rp ${angka(n)}`);
const persen = (n: number | null, digits = 1) =>
  n === null ? "-" : `${(n * 100).toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

interface Props {
  actionPlanId: number;
  theme: Theme;
  readOnly?: boolean;
  /** Perubahan yang belum disimpan. Disimpan di parent supaya tidak hilang saat pindah tab. */
  draft?: AnalisaRecord | null;
  onDraftChange?: (draft: AnalisaRecord | null) => void;
  saveError?: string | null;
}

export async function saveAnalisaDraft(actionPlanId: number, draft: AnalisaRecord) {
  const res = await fetch(`/api/action-plan/${actionPlanId}/analisa`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(draft),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || "Gagal menyimpan analisa");
}

const bulat = (n: number) => Math.round(n * 100) / 100;

/** Subtotal kategori = jumlah item (kalau ada), realisasi = total mingguan */
function hitungUlang(k: AnalisaKategori, jumlahMinggu: number) {
  if (k.items.length) k.mingguan = Array.from({ length: jumlahMinggu }, (_, i) => bulat(sum(k.items.map((it) => it.mingguan[i] ?? 0))));
  k.realisasi = bulat(sum(k.mingguan));
}

/** Input angka format Indonesia (1.234,5). Saat diketik teksnya dibiarkan apa adanya. */
function NumberInput({ value, onChange, label, style }: {
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
  style: React.CSSProperties;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      inputMode="decimal"
      aria-label={label}
      style={style}
      value={text ?? (value === null ? "" : value.toLocaleString("id-ID", { maximumFractionDigits: 4 }))}
      onFocus={(e) => {
        setText(value === null ? "" : String(value).replace(".", ","));
        const el = e.target;
        requestAnimationFrame(() => el.select());
      }}
      onBlur={() => setText(null)}
      onChange={(e) => {
        const next = e.target.value.replace(/[^0-9.,-]/g, "");
        setText(next);
        const n = Number(next.replace(/\./g, "").replace(",", "."));
        if (next === "") onChange(null);
        else if (Number.isFinite(n)) onChange(n);
      }}
    />
  );
}

export default function AnalisaBody({ actionPlanId, theme, readOnly = false, draft, onDraftChange, saveError }: Props) {
  const t = tk[theme];
  const url = `/api/action-plan/${actionPlanId}/analisa`;
  const inputRef = useRef<HTMLInputElement>(null);

  const [saved, setData] = useState<AnalisaRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const data = draft ?? saved;
  const editable = !readOnly && !!onDraftChange;

  const edit = (mutate: (d: AnalisaRecord) => void) => {
    if (!data) return;
    const next = structuredClone(data);
    mutate(next);
    onDraftChange?.(next);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json.data);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data analisa.");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(url, { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json.data);
      onDraftChange?.(null); // file baru menggantikan editan yang belum disimpan
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal upload file.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setData(null);
      onDraftChange?.(null);
    } catch {
      setError("Gagal menghapus analisa.");
    } finally {
      setBusy(false);
    }
  };

  // Style
  const card: React.CSSProperties = { background: t.cardbg, border: `1px solid ${t.border}`, borderRadius: 10 };
  const line = "1px solid #000000";
  const th: React.CSSProperties = {
    background: HEAD_BG, color: HEAD_TEXT, padding: "8px 10px", fontSize: 12, fontWeight: 700,
    textAlign: "right", whiteSpace: "nowrap", borderBottom: line, borderRight: line,
  };
  const td: React.CSSProperties = {
    padding: "7px 10px", fontSize: 13, textAlign: "right", whiteSpace: "nowrap",
    borderBottom: line, borderRight: line, fontVariantNumeric: "tabular-nums", color: t.text,
  };
  // kolom pertama tetap terlihat saat tabel digeser ke samping
  const first: React.CSSProperties = { position: "sticky", left: 0, textAlign: "left", zIndex: 1 };
  const firstTd: React.CSSProperties = { ...td, ...first, background: t.cardbg, whiteSpace: "normal", minWidth: 180 };
  const firstTh: React.CSSProperties = { ...th, ...first };

  /** Sel status: warna memenuhi seluruh kolom, bukan hanya di belakang teks */
  const statusCell = (status: StatusEfisiensi | "Tercapai" | "Belum Tercapai", base: React.CSSProperties) => {
    if (!status) return <td style={{ ...base, textAlign: "center" }}>-</td>;
    const c = status === "Efisien" || status === "Tercapai" ? t.green : t.red;
    return <td style={{ ...base, background: c.bg, color: c.text, fontSize: 12, fontWeight: 700, textAlign: "center" }}>{status}</td>;
  };

  const button = (tone: { bg: string; text: string; border: string }): React.CSSProperties => ({
    display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, fontSize: 13,
    fontWeight: 600, background: tone.bg, color: tone.text, border: `1px solid ${tone.border}`,
    cursor: busy ? "wait" : "pointer", opacity: busy ? 0.6 : 1,
  });

  const input: React.CSSProperties = {
    background: t.inputBg, color: t.text, border: `1px solid ${t.borderInput}`, borderRadius: 6,
    padding: "4px 6px", fontSize: 13, fontFamily: "inherit", fontWeight: "inherit",
  };
  const numberCell = (value: number | null, label: string, onChange: (v: number | null) => void, width = 110) => (
    <NumberInput value={value} label={label} onChange={onChange} style={{ ...input, width, textAlign: "right" }} />
  );
  const textCell = (value: string, label: string, onChange: (v: string) => void, width: number | string = "100%") => (
    <input aria-label={label} value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} style={{ ...input, width }} />
  );
  const small: React.CSSProperties = {
    background: "transparent", border: `1px dashed ${t.borderInput}`, color: t.text, borderRadius: 6,
    padding: "3px 8px", fontSize: 12, cursor: "pointer", whiteSpace: "nowrap",
  };

  // tombol + Item, + Minggu, dan Hapus minggu
  const outlined: React.CSSProperties = { ...small, border: "1px solid #000000" };

  const section = (title: string, children: React.ReactNode) => (
    <section style={{ ...card, borderRadius: 0, overflow: "hidden" }}>
      <h3 style={{ margin: 0, background: "#000000", color: "#FFFFFF", fontWeight: 700, padding: "6px 10px", fontSize: 13, letterSpacing: 0.3 }}>{title}</h3>
      <div style={{ overflowX: "auto" }}>
        <table className="analisa-table" style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0 }}>{children}</table>
      </div>
    </section>
  );

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", gap: 10, padding: 40, color: t.textSub }}>
        <Spinner size={22} color={t.blue.text} /> Memuat analisa...
      </div>
    );
  }

  const totalBudget = data ? sum(data.kategori.map((k) => k.budget)) : 0;
  const totalRealisasi = data ? sum(data.kategori.map((k) => k.realisasi)) : 0;
  const perMinggu = data ? data.minggu.map((_, i) => sum(data.kategori.map((k) => k.mingguan[i] ?? 0))) : [];
  const totalMingguan = sum(perMinggu);
  const jumlahMinggu = data?.minggu.length ?? 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 10 }}>
      {/* kolom paling kanan tanpa garis, supaya tidak dobel dengan tepi kartu */}
      <style>{".analisa-table tr > :last-child { border-right: none !important; }"}</style>
      {!readOnly && (
        <div style={{ ...card, padding: 12, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 200, fontSize: 12, color: t.textMuted }}>
            {data
              ? <><span style={{ fontFamily: FONT_MONO }}>{data.sourceFilename}</span></>
              : "Belum ada analisa. Upload file."}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xlsm"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} style={button(t.blue)}>
            {busy ? <Spinner size={14} color={t.blue.text} /> : <Upload size={14} />}
            {data ? "" : ""}
          </button>
          {data && (
            <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)} style={button(t.red)}>
              <Trash2 size={14} />
            </button>
          )}
        </div>
      )}

      {error && (
        <div role="alert" style={{ padding: 12, borderRadius: 8, fontSize: 13, background: t.red.bg, color: t.red.text, border: `1px solid ${t.red.border}` }}>
          {error}
        </div>
      )}

      {saveError && (
        <div role="alert" style={{ padding: 12, borderRadius: 8, fontSize: 13, background: t.red.bg, color: t.red.text, border: `1px solid ${t.red.border}` }}>
          {saveError}
        </div>
      )}

      {draft && (
        <div style={{ ...card, padding: 10, fontSize: 13, color: t.text, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ flex: 1 }}>Ada perubahan yang belum disimpan. Klik <b>Simpan</b> di bawah.</span>
          <button type="button" style={small} onClick={() => onDraftChange?.(null)}>Batalkan perubahan</button>
        </div>
      )}

      {!data && readOnly && !error && (
        <div style={{ ...card, padding: 32, textAlign: "center", color: t.textMuted, fontSize: 13 }}>Belum ada data analisa.</div>
      )}

      {data && (
        <>
          {!draft && data.peringatan.length > 0 && (
            <div style={{ padding: 12, borderRadius: 8, fontSize: 13, background: t.cardbg, color: t.text, border: `1px solid ${t.red.border}` }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 700, color: t.red.text }}>
                <AlertTriangle size={14} /> Perlu dicek di file Excel
              </div>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, listStyle: "disc" }}>
                {data.peringatan.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
          )}

          {/* {data.noApFile && (
            <div style={{ fontSize: 12, color: t.textMuted }}>NO AP di file: <b style={{ color: t.text }}>{data.noApFile}</b></div>
          )} */}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            {[
              { label: "Total Budget", value: rupiah(totalBudget) },
              { label: "Total Realisasi", value: rupiah(totalRealisasi) },
              { label: "Budget vs Realisasi", value: persen(bagi(totalRealisasi, totalBudget)) },
            ].map((s) => (
              <div key={s.label} style={{ ...card, padding: 12, border: `1px solid ${t.text}` }}>
                <div style={{ fontSize: 12, color: t.text }}>{s.label}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: t.text }}>{s.value}</div>
              </div>
            ))}
          </div>

          {section("Target vs Realisasi Penjualan", <>
            <thead>
              <tr>
                <th style={firstTh}>Objective Program</th>
                <th style={th}>Target</th>
                <th style={th}>Realisasi</th>
                {/* <th style={th}>Pencapaian</th> */}
                <th style={{ ...th, textAlign: "center" }}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {([
                ["Total (dos)", "targetDos", "realisasiDos", 2, false],
                ["Rata-rata per minggu (dos)", null, null, 2, false],
                ["Penjualan (bks)", "targetBks", "realisasiBks", 0, false],
                ["Penjualan (Rp)", "targetRp", "realisasiRp", 0, true],
              ] as const).map(([label, targetKey, realKey, digits, money]) => {
                const target = targetKey ? data[targetKey] : bagi(data.targetDos, jumlahMinggu);
                const real = realKey ? data[realKey] : bagi(data.realisasiDos, jumlahMinggu);
                const show = (value: number | null, key: typeof targetKey | typeof realKey, name: string) =>
                  editable && key
                    ? numberCell(value, `${name} ${label}`, (v) => edit((d) => { d[key] = v; }), 140)
                    : money ? rupiah(value) : angka(value, digits);
                return (
                  <tr key={label}>
                    <td style={firstTd}>{label}</td>
                    <td style={td}>{show(target, targetKey, "Target")}</td>
                    <td style={td}>{show(real, realKey, "Realisasi")}</td>
                    {/* <td style={td}>{persen(bagi(real, target))}</td> */}
                    {statusCell(target === null || real === null ? null : real >= target ? "Tercapai" : "Belum Tercapai", td)}
                  </tr>
                );
              })}
            </tbody>
          </>)}

          {section("1. Ringkasan Budget vs Realisasi & Efisiensi Biaya", <>
            <thead>
              <tr>
                <th style={firstTh}>Kategori Biaya</th>
                {["Budget (Rp)", "Realisasi (Rp)", "Serapan", "Cost/Pack Pengajuan", "Cost/Pack Realisasi", "Cost Ratio Pengajuan", "Cost Ratio Realisasi", "Status"].map((h) => (
                  <th key={h} style={h === "Status" ? { ...th, textAlign: "center" } : th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...data.kategori, { nama: "TOTAL BIAYA", budget: totalBudget, realisasi: totalRealisasi }].map((k, i) => {
                const h = hitungBaris(k.budget, k.realisasi, data);
                const total = i === data.kategori.length;
                const cell = total ? { ...td, ...TOTAL_STYLE } : td;
                return (
                  <tr key={`${k.nama}-${i}`}>
                    <td style={total ? { ...firstTd, ...TOTAL_STYLE } : firstTd}>
                      {editable && !total ? textCell(k.nama, "Nama kategori", (v) => edit((d) => { d.kategori[i].nama = v; })) : k.nama}
                    </td>
                    <td style={cell}>
                      {editable && !total ? numberCell(k.budget, `Budget ${k.nama}`, (v) => edit((d) => { d.kategori[i].budget = v ?? 0; }), 130) : rupiah(k.budget)}
                    </td>
                    <td style={cell}>
                      {editable && !total ? numberCell(k.realisasi, `Realisasi ${k.nama}`, (v) => edit((d) => { d.kategori[i].realisasi = v ?? 0; }), 130) : rupiah(k.realisasi)}
                    </td>
                    <td style={cell}>{persen(h.serapan)}</td>
                    <td style={cell}>{rupiah(h.costPackPengajuan)}</td>
                    <td style={cell}>{rupiah(h.costPackRealisasi)}</td>
                    <td style={cell}>{persen(h.ratioPengajuan, 2)}</td>
                    <td style={cell}>{persen(h.ratioRealisasi, 2)}</td>
                    {statusCell(h.status, cell)}
                  </tr>
                );
              })}
            </tbody>
          </>)}

          {section(`2. Rincian Realisasi Biaya per Minggu (${data.minggu[0]} – ${data.minggu[jumlahMinggu - 1]})`, <>
            <thead>
              <tr>
                <th style={firstTh}>Item / Komponen Biaya</th>
                {data.minggu.map((m, i) => (
                  <th key={i} style={th}>
                    {editable ? textCell(m, `Label minggu ${i + 1}`, (v) => edit((d) => { d.minggu[i] = v; }), 64) : m}
                  </th>
                ))}
                <th style={th}>Total (Rp)</th>
                <th style={th}>Porsi</th>
              </tr>
            </thead>
            <tbody>
              {data.kategori.map((k, ki) => (
                <React.Fragment key={ki}>
                  {[{ nama: k.nama, mingguan: k.mingguan, item: -1 }, ...k.items.map((it, item) => ({ ...it, item }))].map((row) => {
                    const induk = row.item < 0;
                    const cell = induk ? { ...td, fontWeight: 700, background: t.contentBg } : td;
                    // subtotal kategori dihitung otomatis kalau punya item
                    const bisaIsi = editable && (!induk || k.items.length === 0);
                    return (
                      <tr key={row.item}>
                        <td style={induk ? { ...firstTd, fontWeight: 700, background: t.contentBg } : { ...firstTd, paddingLeft: 24 }}>
                          {induk ? (
                            <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
                              <span>{ki + 1}. {row.nama}</span>
                              {editable && (
                                <button
                                  type="button"
                                  style={outlined}
                                  onClick={() => edit((d) => {
                                    const kat = d.kategori[ki];
                                    // item pertama mewarisi angka kategori supaya tidak hilang
                                    const awal = kat.items.length ? d.minggu.map(() => 0) : [...kat.mingguan];
                                    kat.items.push({ nama: "", mingguan: awal });
                                    hitungUlang(kat, d.minggu.length);
                                  })}
                                >
                                  + Item
                                </button>
                              )}
                            </div>
                          ) : editable ? (
                            <div style={{ display: "flex", gap: 6 }}>
                              {textCell(row.nama, "Nama item", (v) => edit((d) => { d.kategori[ki].items[row.item].nama = v; }))}
                              <button
                                type="button"
                                title="Hapus item"
                                aria-label={`Hapus item ${row.nama}`}
                                style={{ ...small, color: t.red.text }}
                                onClick={() => edit((d) => {
                                  const kat = d.kategori[ki];
                                  kat.items.splice(row.item, 1);
                                  if (!kat.items.length) kat.mingguan = d.minggu.map(() => 0);
                                  hitungUlang(kat, d.minggu.length);
                                })}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ) : (
                            row.nama
                          )}
                        </td>
                        {row.mingguan.map((v, i) => (
                          <td key={i} style={cell}>
                            {bisaIsi
                              ? numberCell(v, `${row.nama} ${data.minggu[i]}`, (n) => edit((d) => {
                                  const kat = d.kategori[ki];
                                  (induk ? kat : kat.items[row.item]).mingguan[i] = n ?? 0;
                                  hitungUlang(kat, d.minggu.length);
                                }))
                              : v ? rupiah(v) : "-"}
                          </td>
                        ))}
                        <td style={cell}>{rupiah(sum(row.mingguan))}</td>
                        <td style={cell}>{persen(bagi(sum(row.mingguan), totalMingguan))}</td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
              <tr>
                <td style={{ ...firstTd, ...TOTAL_STYLE }}>GRAND TOTAL REALISASI BIAYA</td>
                {perMinggu.map((v, i) => <td key={i} style={{ ...td, ...TOTAL_STYLE }}>{rupiah(v)}</td>)}
                <td style={{ ...td, ...TOTAL_STYLE }}>{rupiah(totalMingguan)}</td>
                <td style={{ ...td, ...TOTAL_STYLE }}>{persen(bagi(totalMingguan, totalMingguan))}</td>
              </tr>
            </tbody>
          </>)}

          {editable && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                style={outlined}
                disabled={jumlahMinggu >= 60}
                onClick={() => edit((d) => {
                  const last = d.minggu[d.minggu.length - 1];
                  const match = last.match(/^(\D*)(\d+)$/);
                  d.minggu.push(match ? `${match[1]}${Number(match[2]) + 1}` : `W${d.minggu.length + 1}`);
                  d.kategori.forEach((k) => [k, ...k.items].forEach((row) => row.mingguan.push(0)));
                })}
              >
                + Minggu
              </button>
              <button
                type="button"
                style={outlined}
                disabled={jumlahMinggu <= 1}
                onClick={() => edit((d) => {
                  d.minggu.pop();
                  d.kategori.forEach((k) => {
                    [k, ...k.items].forEach((row) => row.mingguan.pop());
                    hitungUlang(k, d.minggu.length);
                  });
                })}
              >
                Hapus minggu terakhir
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmModal
        open={confirmDelete}
        title="Hapus Analisa"
        message="Data analisa untuk action plan ini akan dihapus. Lanjutkan?"
        confirmLabel="Hapus"
        danger
        theme={theme}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}