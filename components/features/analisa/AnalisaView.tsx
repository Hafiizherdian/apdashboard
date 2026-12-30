"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Upload, Trash2, AlertTriangle } from "lucide-react";
import { tk, Theme, Spinner, ConfirmModal, FONT_MONO } from "@/components/layout/share";
import { bagi, hitungBaris, sum, type AnalisaRecord, type StatusEfisiensi } from "@/lib/utils/analisa";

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
}

export default function AnalisaView({ actionPlanId, theme, readOnly = false }: Props) {
  const t = tk[theme];
  const url = `/api/action-plan/${actionPlanId}/analisa`;
  const inputRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState<AnalisaRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
      {/* {!readOnly && (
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
      )} */}

      {error && (
        <div role="alert" style={{ padding: 12, borderRadius: 8, fontSize: 13, background: t.red.bg, color: t.red.text, border: `1px solid ${t.red.border}` }}>
          {error}
        </div>
      )}

      {!data && !error && (
        <div style={{ ...card, padding: 32, textAlign: "center", color: t.textMuted, fontSize: 13 }}>Belum ada data analisa.</div>
      )}

      {data && (
        <>
          {data.peringatan.length > 0 && (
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

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10,}}>
            {[
              { label: "Total Budget", value: rupiah(totalBudget) },
              { label: "Total Realisasi", value: rupiah(totalRealisasi) },
              { label: "Budget vs Realisasi", value: persen(bagi(totalRealisasi, totalBudget)) },
            ].map((s) => (
              <div key={s.label} style={{ ...card, padding: 12, border: `1px solid ${t.text}`  }}>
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
                ["Total (dos)", data.targetDos, data.realisasiDos, 2, false],
                ["Rata-rata per minggu (dos)", bagi(data.targetDos, jumlahMinggu), bagi(data.realisasiDos, jumlahMinggu), 2, false],
                ["Penjualan (bks)", data.targetBks, data.realisasiBks, 0, false],
                ["Penjualan (Rp)", data.targetRp, data.realisasiRp, 0, true],
              ] as const).map(([label, target, real, digits, money]) => (
                <tr key={label}>
                  <td style={firstTd}>{label}</td>
                  <td style={td}>{money ? rupiah(target) : angka(target, digits)}</td>
                  <td style={td}>{money ? rupiah(real) : angka(real, digits)}</td>
                  {/* <td style={td}>{persen(bagi(real, target))}</td> */}
                  {statusCell(target === null || real === null ? null : real >= target ? "Tercapai" : "Belum Tercapai", td)}
                </tr>
              ))}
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
                    <td style={total ? { ...firstTd, ...TOTAL_STYLE } : firstTd}>{k.nama}</td>
                    <td style={cell}>{rupiah(k.budget)}</td>
                    <td style={cell}>{rupiah(k.realisasi)}</td>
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
                {data.minggu.map((m) => <th key={m} style={th}>{m}</th>)}
                <th style={th}>Total (Rp)</th>
                <th style={th}>Porsi</th>
              </tr>
            </thead>
            <tbody>
              {data.kategori.map((k, ki) => (
                <React.Fragment key={`${k.nama}-${ki}`}>
                  {[{ nama: `${ki + 1}. ${k.nama}`, mingguan: k.mingguan, induk: true }, ...k.items.map((i) => ({ ...i, induk: false }))].map((row, ri) => {
                    const cell = row.induk ? { ...td, fontWeight: 700, background: t.contentBg } : td;
                    return (
                      <tr key={ri}>
                        <td style={row.induk ? { ...firstTd, fontWeight: 700, background: t.contentBg } : { ...firstTd, paddingLeft: 24 }}>{row.nama}</td>
                        {row.mingguan.map((v, i) => <td key={i} style={cell}>{v ? rupiah(v) : "-"}</td>)}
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