'use client';

import { tk, Theme, CardBox, FONT_MONO } from "@/components/layout/share";
import { FileText, ArrowLeft, Calendar, Landmark } from 'lucide-react';
import { Table, TableColumn } from "@/components/ui/Table";
import { FolderTabs } from "@/components/ui/FolderTabs";
import {
  ActionPlanFilterBar,
  useActionPlanFilters,
  ActionPlanFilterState,
  EMPTY_AP_FILTER_OPTIONS,
  ActionPlanFilterOptions,
  filterStateToParams,
} from "@/components/ui/Filter";
import { useCallback, useEffect, useState } from "react";
import ActionPlanDetailView from "@/components/features/action-plan/ActionPlanDetailView";
import EvaluasiDetailView from "@/components/features/evaluasi/EvaluasiDetailView";
import AnalisaView from "@/components/features/analisa/AnalisaView"

const GAP = 8;

interface TableRow {
  id: number;
  area: string;
  no: string;
  tipe: string;
  brand: string;
  program: string;
  jenis: string;
  mulai: string | null;
  selesai: string | null;
  Angbiaya: number;
  jasa: number;
  posm: number;
  trial: number;
  Totbiaya: number;
  estimasiSales: number;
  tarsales: number;
  costratio: number | null;
  costperpack: number | null;
  status: "Running" | "Closed";
  entri: string | null;
}

function DataAP({ theme }: { theme: Theme }) {
  const t = tk[theme];

  const [filters, setFilters, filtersReady] = useActionPlanFilters();
  const [filterOptions, setFilterOptions] = useState<ActionPlanFilterOptions>(EMPTY_AP_FILTER_OPTIONS);
  const [sortBy, setSortBy] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  };

  useEffect(() => {
    fetch("/api/action-plan/filter-options")
      .then((res) => res.json())
      .then((data) => setFilterOptions({
        area: data.area ?? [],
        kategori: data.kategori ?? [],
        brand: data.brand ?? [],
        status: data.status ?? [],
      }))
      .catch((err) => console.error("Gagal ambil opsi filter:", err));
  }, []);

  // Breakpoint disamakan dengan EntriAP (< 1024px agar tablet masuk ke mode Card)
  const [isMobile, setIsMobile] = useState<boolean>(false);
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const [data, setData] = useState<TableRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!filtersReady) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        view: "table",
        page: "1",
        pageSize: "100",
        ...filterStateToParams(filters),
      });
      const res = await fetch(`/api/action-plan?${qs.toString()}`);
      if (!res.ok) throw new Error("Gagal mengambil data");
      const json = await res.json();
      setData(json.items as TableRow[]);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data action plan.");
    } finally {
      setLoading(false);
    }
  }, [filters, filtersReady]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const formatDate = (date?: string | null) => {
    if (!date) return "-";
    const d = new Date(date);
    const bulan = [
      "Januari","Februari","Maret","April","Mei","Juni",
      "Juli","Agustus","September","Oktober","November","Desember"
    ];
    return `${String(d.getDate()).padStart(2, "0")}/${bulan[d.getMonth()]}/${String(d.getFullYear()).slice(-2)}`;
  };

  const formatRupiah = (v: number | null | undefined) =>
    (v ?? 0).toLocaleString('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 });

  // ---- State untuk modal detail (read-only) ----
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [detailTab, setDetailTab] = useState<'program' | 'analisa' | 'evaluasi'>('program'); 

  const openDetail = useCallback(async (row: TableRow) => {
    setDetailOpen(true);
    setDetailTab('program'); 
    setDetailLoading(true);
    setDetailError(null);
    setDetailData(null);
    try {
      const res = await fetch(`/api/action-plan/${row.id}`);
      if (!res.ok) throw new Error("Gagal mengambil detail");
      const json = await res.json();
      setDetailData(json.data);
    } catch (err) {
      console.error(err);
      setDetailError("Gagal memuat detail action plan.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const closeDetail = () => {
    setDetailOpen(false);
    setDetailData(null);
    setDetailError(null);
  };

  const columns: TableColumn<TableRow>[] = [
    {
      key: "action", label: "Action", align: "center", sortable: false,
      isSticky: true, stickyLeft: 0, width: "64px", stickyWidth: "64px",
      render: (row) => (
        <button
          type="button"
          onClick={() => openDetail(row)}
          title="Lihat detail"
          aria-label={`Lihat detail ${row.no}`}
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, background: t.emerald.text, color: t.cardbg, border: 'none', borderRadius: 6, cursor: 'pointer' }}
        >
          <FileText size={16} />
        </button>
      ),
    },
    { key: "area", label: "Lokasi program", isSticky: true, stickyLeft: 64, width: "220px", stickyWidth: "220px", sortable: true },
    { key: "no", label: "No AP", isSticky: true, stickyLeft: 284, width: "170px", stickyWidth: "250px", sortable: true },
    { key: "tipe", label: "Tipe", sortable: true },
    { key: "brand", label: "Brand", sortable: true },
    { key: "program", label: "Nama Program", sortable: true },
    { key: "jenis", label: "Jenis", sortable: true },
    { key: "mulai", label: "Mulai", sortable: true,  
      render: (row) => (
        <span style={{ fontFamily: FONT_MONO, color: t.text, whiteSpace:"nowrap" }}>
          {formatDate(row.mulai)}
        </span>
      ),
    },
    { key: "selesai", label: "Selesai", sortable: true, 
      render: (row) => (
        <span style={{ fontFamily: FONT_MONO, color: t.text, whiteSpace:"nowrap" }}>
          {formatDate(row.selesai)}
        </span>
      ),
    },
    {
      key: "Angbiaya", label: "Anggaran Biaya", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{formatRupiah(row.Angbiaya)}</span>,
    },
    { key: "jasa", label: "Total Jasa", align: "right", sortable: true, 
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{formatRupiah(row.jasa)}</span>,
    },
    { key: "posm", label: "Total POSM", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{formatRupiah(row.posm)}</span>,
     },
    { key: "trial", label: "Total Trial", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{formatRupiah(row.trial)}</span>,
     },
    { key: "Totbiaya", label: "Total Biaya", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{formatRupiah(row.Totbiaya)}</span>,
     },
    { key: "estimasiSales", label: "Estimasi Sales", align: "right", sortable: true },
    { key: "tarsales", label: "Target Sales", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{formatRupiah(row.tarsales)}</span>,
     },
    {
      key: "costratio", label: "Cost Ratio", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{row.costratio !== null ? `${(row.costratio * 100).toFixed(2)}%` : "-"}</span>,
    },
    {
      key: "costperpack", label: "Cost Per Pack", align: "right", sortable: true,
      render: (row) => <span style={{ fontFamily: FONT_MONO, color: t.textSub }}>{row.costperpack !== null ? formatRupiah(row.costperpack) : "-"}</span>,
    },
    { key: "status", label: "Status", align: "center", sortable: true },
    { key: "entri", label: "Entri", align: "center", sortable: true },
  ];

  const handleFilterChange = (next: ActionPlanFilterState) => {
    setFilters(next);
  };

  const sortedData = [...data].sort((a, b) => {
    if (!sortBy) return 0;
    const valA = (a as any)[sortBy];
    const valB = (b as any)[sortBy];
    if (valA === null || valA === undefined) return 1;
    if (valB === null || valB === undefined) return -1;
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: GAP }}>
      {!detailOpen && (
        <>
          <ActionPlanFilterBar value={filters} onChange={handleFilterChange} options={filterOptions} theme={theme} isMobile={isMobile} />

          {/* <CardBox theme={theme} title="Daftar Action Plan"> */}
            {error && (
              <div className="p-3 mb-3 rounded-md text-sm border" style={{ backgroundColor: t.red.bg, color: t.red.text, borderColor: t.red.border }}>
                {error}
              </div>
            )}
            
            {loading ? (
              <div className="py-10 text-center text-sm" style={{ color: t.textMuted }}>Memuat data...</div>
            ) : sortedData.length === 0 ? (
              <div className="py-10 text-center text-sm" style={{ color: t.textMuted }}>{filters.search ? "Tidak ada hasil pencarian." : "Belum ada data Action Plan."}</div>
            ) : isMobile ? (
              /* ===== TAMPILAN CARD UNTUK MOBILE & TABLET (PERSIS ENTRI AP) ===== */
              <div className="flex flex-col gap-4">
                {sortedData.map((row) => (
                  <div
                    key={row.no}
                    className="group rounded-xl border p-4 flex flex-col gap-3 shadow-sm hover:shadow-md transition-all duration-200 ease-in-out"
                    style={{ borderColor: t.border, backgroundColor: t.cardbg, color: t.text }}
                  >
                    {/* HEADER: Nomor, Judul Program & Brand */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div 
                          className="text-xs font-semibold tracking-wider uppercase mb-1 opacity-70"
                        >
                          {row.no || "-"}
                        </div>
                        {/* Judul Program difokuskan menjadi elemen teks terbesar */}
                        <h3 className="text-base font-bold leading-tight line-clamp-2">
                          {row.program || "-"}
                        </h3>
                      </div>
                      <span
                        className="px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 shadow-sm"
                        style={{ 
                          backgroundColor: t.chipGreen.bg, 
                          color: t.chipGreen.text, 
                          border: `1px solid ${t.chipGreen.border}` 
                        }}
                      >
                        {row.brand || "-"}
                      </span>
                    </div>

                    {/* BODY: Lokasi / Area */}
                    <div className="flex items-center gap-2 text-sm opacity-80">
                      <Landmark size={14} className="shrink-0" />
                      <span className="truncate">{row.area || "-"}</span>
                    </div>

                    {/* DIVIDER */}
                    <hr className="border-t border-dashed my-1 opacity-40" style={{ borderColor: t.border }} />

                    {/* FOOTER INFO: Periode & Biaya */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium opacity-80">
                        <Calendar size={14} className="shrink-0" />
                        <span>
                          {formatDate(row.mulai)} <span className="mx-1 opacity-50">→</span> {formatDate(row.selesai) || "-"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium opacity-80"> 
                      <FileText size={14} className="shrink-0" />
                      <span>
                        Anggaran biaya: {formatRupiah(row.Angbiaya)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium opacity-80"> 
                      <FileText size={14} className="shrink-0" />
                      <span>
                        Anggaran jasa: {formatRupiah(row.jasa)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium opacity-80"> 
                      <FileText size={14} className="shrink-0" />
                      <span>
                        Anggaran posm: {formatRupiah(row.posm)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium opacity-80"> 
                      <FileText size={14} className="shrink-0" />
                      <span>
                        Anggaran trial: {formatRupiah(row.trial)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium opacity-80"> 
                      <FileText size={14} className="shrink-0" />
                      <span>
                        COST RATIO: {row.costratio !== null ? `${(row.costratio * 100).toFixed(2)}%` : "-"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium opacity-80">
                      <FileText size={14} className="shrink-0" />
                      <span>
                        Total biaya: {formatRupiah(row.Totbiaya)}
                      </span>
                    </div>

                    {/* ACTIONS: Tombol Detail */}
                    <div className="flex items-center justify-end pt-2 mt-1">
                      <button
                        onClick={() => openDetail(row)}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity shadow-sm focus:ring-2 focus:ring-offset-1 focus:outline-none"
                        style={{ 
                          background: t.emerald.text, 
                          color: t.cardbg, 
                          border: 'none', 
                          cursor: 'pointer' 
                        }}
                      >
                        <FileText size={14} /> Detail
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* ===== TAMPILAN TABEL UNTUK DESKTOP ===== */
              <Table theme={theme} maxHeight="calc(120vh - 160px)" data={sortedData} columns={columns} rowKey={(row) => row.no} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
            )}
          {/* </CardBox> */}
        </>
      )}

      {/* ============ DETAIL ACTION PLAN (READ-ONLY, FULL PAGE) ============ */}
      {detailOpen && (
        <div
          className="rounded-2xl overflow-hidden shadow-sm flex flex-col"
          style={{ backgroundColor: t.cardbg, border: `1px solid ${t.borderCard}`, minHeight: 'calc(100vh - 16px)' }}
        >
          {/* Header (sama dengan EntriAP) */}
          <div
            className="shrink-0 px-5 py-4 flex items-center justify-between gap-3 flex-wrap"
            style={{ backgroundColor: t.headerbg, borderBottom: `1px solid ${t.border}` }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={closeDetail}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium shrink-0 transition-colors cursor-pointer"
                style={{ backgroundColor: t.gray.bg, color: t.text, border: `1px solid ${t.border}` }}
              >
                <ArrowLeft size={16} />
                Kembali
              </button>
              {!isMobile && <img src="logo-cgkn.png" alt="CGKN" width={20} height={20} />}
              <div className="min-w-0">
                <h2 className="text-base font-semibold truncate" style={{ color: t.text }}>
                  {detailLoading || !detailData ? "Memuat detail..." : (detailData.nama_program || "Detail Action Plan")}
                </h2>
                {!detailLoading && detailData && (
                  <div className="flex items-center gap-2 mt-0.5 text-xs" style={{ color: t.textMuted, fontFamily: 'IBM Plex Mono,monospace' }}>
                    <span>{detailData.no_action_plan || "-"}</span>
                    <span style={{ opacity: 0.5 }}>•</span>
                    <span className="truncate">{detailData.brand || "-"}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tab Program / Evaluasi */}
          {!detailLoading && detailData && (
            <div className="shrink-0" style={{ backgroundColor: t.headerbg }}>
              <FolderTabs
                theme={theme}
                ariaLabel="Bagian detail action plan"
                value={detailTab}
                onChange={setDetailTab}
                tabs={[
                  { id: 'program', label: 'Detail Program' },
                  { id: 'analisa', label: 'Analisa'},
                  { id: 'evaluasi', label: 'Evaluasi' },
                ]}
              />
            </div>
          )}

          {/* Body */}
          <div className="flex-1 overflow-y-auto">
            {detailLoading && (
              <div className="py-10 text-center text-sm" style={{ color: t.textMuted }}>Memuat detail...</div>
            )}
            {detailError && (
              <div className="p-3 m-3 rounded-md text-sm border" style={{ backgroundColor: t.red.bg, color: t.red.text, borderColor: t.red.border }}>
                {detailError}
              </div>
            )}
            {!detailLoading && !detailError && detailData && (
              detailTab === 'program' ? (
                <ActionPlanDetailView detail={detailData} formatRupiah={(v) => formatRupiah(v)} isMobile={isMobile} />
                ) : detailTab === "analisa" ? (
                                <AnalisaView key={detailData.id} actionPlanId={detailData.id} theme={theme} />
              ) : (
                <EvaluasiDetailView evaluasi={detailData.evaluasiDetail} formatRupiah={(v) => formatRupiah(v)} isMobile={isMobile} />
              )
            )}
          </div>

          {/* Footer */}
          {!detailLoading && detailData && (
            <div
              className="shrink-0 px-4 py-3 flex items-center justify-end"
              style={{ borderTop: `1px solid ${t.borderCard}` }}
            >
              <button
                onClick={closeDetail}
                className="px-4 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer"
                style={{ backgroundColor: t.gray.bg, color: t.text, border: `1px solid ${t.border}` }}
              >
                Kembali
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DataAP;