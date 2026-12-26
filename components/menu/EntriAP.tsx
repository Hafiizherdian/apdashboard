"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Trash2, ArrowLeft, Calendar, Landmark, Upload, FileSpreadsheet, X } from "lucide-react";
import { AreaConfig } from "@/lib/config/areaConfig";
import { tk, Theme, Spinner, ConfirmModal, FormGroup, FONT_MONO, CardBox } from "@/components/layout/share";
import {
  ActionPlanFilterBar,
  DEFAULT_AP_FILTER_STATE,
  EMPTY_AP_FILTER_OPTIONS,
  ActionPlanFilterState,
  ActionPlanFilterOptions,
  filterStateToParams,
} from "@/components/ui/Filter";
import ExcelReplicaBody from "@/components/apreplica"
import EvaluasiReplicaBody from "@/components/features/evaluasi/evaluasireplica"
import { Table, TableColumn } from "@/components/ui/Table";

// ---------- Types ----------

interface ActionPlanListItem {
  id: number;
  no_action_plan: string | null;
  perwakilan_agen: string | null;
  brand: string | null;
  nama_program: string | null;
  tgl_mulai: string | null;
  tgl_selesai: string | null;
  total_biaya: number | null;
  created_at: string;
}

interface ActionPlanDetail extends ActionPlanListItem {
  jenis_program: string | null;
  lokasi_program: string | null;
  ditujukan_kepada: string | null;
  tembusan: string[] | null;
  lama_program_hari: number | null;
  total_biaya_yang_dibutuhkan: number | null;
  cost_ratio_percent: number | null;
  source_filename: string | null;
  uraian: string | null;
  LatarBelakang: string | null;
  Objektif: string | null;
  TargetProgram: {
    id: number;
    uraian: string;
    brand: string;
    wbp: number | null;
    rbp: number | null;
    cbp: number | null;
    estimasiSales: number | null;
    estimasiTotal: number | null;
  }[];
  TargetEvent: {
    id: number;
    JenisProgram: string;
    target: string;
    brand: string;
    qty: number | null;
    harga: number | null;
    TargetPenjualan: number | null;
    estimasiTotal: number | null;
  }[];
  DataDistribusi: {
    id: number;
    wilayah: string;
    outlet: number | null;
    avaibility: number | null;
    visibility: number | null;
    avg: number | null;
    status: string | null;
    keterangan: string | null;
    estimasiTotal: number | null;
  }[];
  Mekanisme: string | null;
  anggaranBiaya: {
    id: number;
    uraian: string;
    qty: number | null;
    satuan: string | null;
    hargaUnit: number | null;
    totalBiaya: number | null;
  }[];
  thl: {
    id: number;
    jasaperorg: string;
    jumlahtng: number | null;
    harikerja: number | null;
    imbalanperhari: number | null;
    estimasiTotal: number | null;
  }[];
  barangPromo: {
    id: number;
    namaBarang: string;
    origin: string | null;
    satuan: string | null;
    qty: number | null;
    hargaUnit: number | null;
    estimasiTotal: number | null;
  }[];
  brandjln: {
    id: number;
    Programjln: string;
    qtybks: number | null;
    hrgbks: number | null;
    Nominal: number | null;
    estimasiTotal: number | null;
  }[];
  tbyd: {
    id: number;
    biayapromo: number | null;
    jasaperorg: number | null;
    kbtbrgprm: number | null;
    trialtaste: number | null;
    estimasiTotal: number | null;
  }[];
  transfer: {
    id: number;
    jenis: string;
    tanggal: string | null;
    jumlah: number | null;
  }[];
  analisa: {
    id: number;
    analisabiaya: string;
    costperpack: number | null;
    costratio: number | null;
    totalcostperpack: number | null;
    totalcostratio: number | null;
  }[];
}

interface RegionalOpt {
  id: string;
  name: string;
}

const formatRupiah = (n: number | null | undefined) => {
  if (n === null || n === undefined) return "-";
  return `Rp${n.toLocaleString("id-ID")}`;
};

const formatAngka = (n: number | null | undefined) => {
  if (n === null || n === undefined) return "-";
  return n.toLocaleString("id-ID");
};

const GAP = 8;

// const DETAIL_SECTIONS: { id: string; label: string;}[] = [
//   { id: "sec-info", label: "Informasi Utama", },
//   { id: "sec-latar", label: "Latar Belakang",},
//   { id: "sec-objektif", label: "Objektif", },
//   { id: "sec-target-program", label: "Target Program", },
//   { id: "sec-target-event", label: "Target Event", },
//   { id: "sec-distribusi", label: "Data Distribusi", },
//   { id: "sec-mekanisme", label: "Mekanisme", },
//   { id: "sec-anggaran", label: "Anggaran", },
//   { id: "sec-thl", label: "THL", },
//   { id: "sec-barang", label: "Barang Promo", },
//   { id: "sec-brand", label: "Brand", },
//   { id: "sec-Totalbiaya", label: "Total Biaya", },
//   { id: "sec-transfer", label: "Transfer", },
//   { id: "sec-analisa", label: "Analisa", },
// ];

// ---------- API helpers ----------

async function apiFetchList(params: {
  page: number;
  pageSize: number;
  search: string;
  filters: ActionPlanFilterState;
}) {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    ...(params.search ? { search: params.search } : {}),
    ...filterStateToParams(params.filters),
  });
  const res = await fetch(`/api/action-plan?${qs.toString()}`);
  if (!res.ok) throw new Error("Gagal mengambil daftar action plan");
  const json = await res.json();
  return { items: json.items as ActionPlanListItem[], total: json.total as number };
}

async function apiFetchDetail(id: number) {
  const res = await fetch(`/api/action-plan/${id}`);
  if (!res.ok) throw new Error("Gagal mengambil detail action plan");
  const json = await res.json();
  return json.data as ActionPlanDetail;
}

async function apiSaveDetail(id: number, data: Partial<ActionPlanDetail>) {
  const res = await fetch(`/api/action-plan/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Gagal menyimpan perubahan");
  const json = await res.json();
  return json.data as ActionPlanDetail;
}

async function apiDelete(id: number) {
  const res = await fetch(`/api/action-plan/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Gagal menghapus data");
}

async function apiUpload(file: File, regional: string) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("regionalId", regional);
  const res = await fetch("/api/action-plan/upload", { method: "POST", body: formData });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error || "Gagal upload file");
  return json.id as number;
}

// ---------- Component ----------

export default function EntriAP({ theme }: { theme: Theme }) {
  const [filters, setFilters] = useState<ActionPlanFilterState>(DEFAULT_AP_FILTER_STATE);
  const [filterOptions, setFilterOptions] = useState<ActionPlanFilterOptions>(EMPTY_AP_FILTER_OPTIONS);
  const [sortBy, setSortBy] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(key);
      setSortOrder("asc");
    }
  };

  // Reset ke halaman 1 setiap kali filter berubah, biar gak nyangkut
  // di halaman yang jadi kosong setelah data ke-filter.
  const handleFilterChange = (next: ActionPlanFilterState) => {
    setPage(1);
    setFilters(next);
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

  // Breakpoint: <768 dianggap mobile (HP), 768-1024 tablet ikut layout mobile juga
  // biar tabel lebar gak overflow. Tablet lanskap besar (>1024) masih bisa lihat tabel.
  const [isMobile, setIsMobile] = useState<boolean>(false);
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const [items, setItems] = useState<ActionPlanListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
const [isDragging, setIsDragging] = useState(false);
const [allRegionals, setAllRegionals] = useState<RegionalOpt[]>([]);
const [manualRegional, setManualRegional] = useState("");
const fileInputRef = useRef<HTMLInputElement>(null);

useEffect(() => {
  fetch("/api/regionals")
    .then((res) => res.json())
    .then((json) => setAllRegionals(json?.data?.regionals ?? []))
    .catch((err) => console.error("Gagal ambil regional:", err));
}, []);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ActionPlanDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailPage, setDetailPage] = useState<"ap" | "evaluasi">("ap");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ActionPlanDetail>>({});

  const [deleteId, setDeleteId] = useState<number | null>(null);

  const modalScrollRef = useRef<HTMLDivElement>(null);

  const pageSize = 20;
  const currentTheme: Theme = theme;
  const t = tk[currentTheme];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Handler untuk mengedit data di dalam tabel (Harga Brand, Anggaran, Barang Promo)
  const handleTableChange = (
    tableName: "TargetProgram" | "TargetEvent" | "anggaranBiaya" | "thl" | "barangPromo" | "DataDistribusi" | "Mekanisme" | "brandjln" | "tbyd" | "transfer" | "analisa",
    index: number,
    field: string,
    value: any
  ) => {
    setEditForm((prev) => {
      const updatedTable = [...((prev[tableName] as any[]) || [])];
      updatedTable[index] = { ...updatedTable[index], [field]: value };
      return { ...prev, [tableName]: updatedTable };
    });
  };

  const fetchList = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const { items, total } = await apiFetchList({ page, pageSize, search, filters });
      setItems(items);
      setTotal(total);
    } catch (err) {
      console.error("Gagal fetch list:", err);
      setListError("Gagal memuat daftar action plan. Cek koneksi ke server / API.");
      setItems([]);
      setTotal(0);
    } finally {
      setLoadingList(false);
    }
  }, [page, search, filters]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

const handleFileSelect = (file: File) => {
  setUploadError(null);
  if (/\.(xlsx|xlsm)$/i.test(file.name)) {
    setSelectedFile(file);
  } else {
    setUploadError("Format tidak didukung. Gunakan .xlsx");
  }
};

const handleUpload = async () => {
  if (!selectedFile || uploading) return;
  if (!manualRegional) {
    setUploadError("Pilih regional terlebih dahulu");
    return;
  }
  setUploading(true);
  setUploadError(null);
  try {
    const newId = await apiUpload(selectedFile, manualRegional);
    setSelectedFile(null);
    setManualRegional("");
    setPage(1);
    await fetchList();
    await openDetail(newId);
  } catch (err: any) {
    console.error("Gagal upload:", err);
    setUploadError(err?.message || "Terjadi kesalahan saat upload.");
  } finally {
    setUploading(false);
  }
};

const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (file) handleFileSelect(file);
  e.target.value = "";
};

  const formatDate = (date?: string | null) => {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "2-digit",
  });
};

  const openDetail = async (id: number) => {
    setSelectedId(id);
    setDetailPage("ap");
    setLoadingDetail(true);
    try {
      const found = await apiFetchDetail(id);
      setDetail(found);
      setEditForm(found);
    } catch (err) {
      console.error("Gagal fetch detail:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
    setEditForm({});
    setSaveError(null);
    setDetailPage("ap");
  };

  const handleSave = async () => {
    if (!selectedId) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await apiSaveDetail(selectedId, editForm);
      setDetail(updated);
      setEditForm(updated);
      await fetchList();
    } catch (err: any) {
      console.error("Gagal simpan:", err);
      setSaveError(err?.message || "Gagal menyimpan perubahan.");
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteId) return;
    try {
      await apiDelete(deleteId);
      if (selectedId === deleteId) closeDetail();
      await fetchList();
    } catch (err) {
      console.error("Gagal hapus:", err);
    } finally {
      setDeleteId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const columns: TableColumn<ActionPlanListItem>[] = [
  {
    key: "action", label: "Action", align: "center", sortable: false,
    isSticky: true, stickyLeft: 0, width: "112px", stickyWidth: "112px",
    render: (row) => (
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          title="Lihat detail"
          aria-label="Lihat detail"
          onClick={(e) => { e.stopPropagation(); openDetail(row.id); }}
          style={{ background: t.emerald.text, color: t.cardbg, border: 'none', borderRadius: 4, padding: '8px 8px', cursor: 'pointer' }}
        >
          <FileText size={20} />
        </button>
        <button
          type="button"
          title="Hapus"
          aria-label="Hapus"
          onClick={(e) => { e.stopPropagation(); setDeleteId(row.id); }}
          style={{ background: t.red.text, color: t.cardbg, border: 'none', borderRadius: 4, padding: '8px 8px', cursor: 'pointer' }}
        >
          <Trash2 size={20} />
        </button>
      </div>
    ),
  },
  { key: "no_action_plan", label: "No. Action Plan", sortable: true },
  { key: "perwakilan_agen", label: "Perwakilan", sortable: true },
  {
    key: "brand", label: "Brand", sortable: true,
    render: (row) => (
      <span
        className="px-2 py-1 rounded-full text-xs font-medium"
        style={{ backgroundColor: t.chipSlate.bg, color: t.chipSlate.text, border: `1px solid ${t.chipSlate.border}` }}
      >
        {row.brand || "-"}
      </span>
    ),
  },
  { key: "nama_program", label: "Program", sortable: true },
  {
    key: "tgl_mulai", label: "Periode", sortable: true,
    render: (row) => (
      <span>{formatDate(row.tgl_mulai)} s/d {formatDate(row.tgl_selesai) || "-"}</span>
    ),
  },
  {
    key: "total_biaya", label: "Total Biaya", align: "right", sortable: true,
    render: (row) => <span>{formatRupiah(row.total_biaya)}</span>,
  },
];

const sortedItems = [...items].sort((a, b) => {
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
    
    <div className="p-2 space-y-2" style={{ backgroundColor: t.pagebg, color: t.text, minHeight: "100vh" }}>
      {!selectedId && (
        <>
        {/* Filter
              FIX: filter bar ini BUKAN elemen paling atas (ada card "Upload
              Action Plan" di atasnya), dan parent-nya (div ini) punya
              className="p-2" (8px) DI ATAS padding <main> (20px) dari
              Home.tsx. Jadi:
              - inset={28}   -> 20 (main) + 8 (p-2) = total padding yang
                                perlu dibatalkan secara horizontal.
              - bleedTop={false} -> jangan tarik ke atas (marginTop negatif),
                                supaya TIDAK overlap/numpuk sama card Upload
                                di atasnya. Sticky tetap jalan normal. */}
          <ActionPlanFilterBar
            value={filters}
            onChange={handleFilterChange}
            options={filterOptions}
            theme={theme}
            isMobile={isMobile}
            inset={28}
            bleedTop={true}
          />
          <div className="flex items-center justify-between flex-wrap gap-2">
  {/* <h1 className="text-xl font-semibold">Entri Action Plan</h1> */}
          </div>

          <div
            className="rounded-xl border p-4 flex flex-col gap-3"
            style={{ borderColor: t.border, backgroundColor: t.cardbg }}
          >
            <span className="text-sm font-semibold" style={{ color: t.text }}>
              Upload Action Plan (.xlsx)
            </span>

            {uploadError && (
              <div className="p-3 rounded-md text-sm border" style={{ backgroundColor: t.red.bg, color: t.red.text, borderColor: t.red.border }}>
                {uploadError}
              </div>
            )}

            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files[0];
                if (f) handleFileSelect(f);
              }}
              onClick={() => !selectedFile && fileInputRef.current?.click()}
              style={{
                border: `2px dashed ${isDragging ? t.blue.border : selectedFile ? t.green.border : t.borderInput}`,
                borderRadius: 10,
                padding: selectedFile ? 14 : 26,
                textAlign: "center",
                background: isDragging ? t.blue.bg : selectedFile ? t.green.bg : t.inputBg,
                cursor: selectedFile ? "default" : "pointer",
                transition: "all 0.2s",
              }}
            >
              {!selectedFile ? (
                <>
                  <div
                    style={{
                      width: 40, height: 40, borderRadius: 10, margin: "0 auto 8px",
                      background: isDragging ? t.blue.bg : t.inputBg,
                      border: `1.5px dashed ${isDragging ? t.blue.border : t.borderInput}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <Upload size={18} color={isDragging ? t.blue.text : t.textMuted} />
                  </div>
                  <div className="text-sm font-medium" style={{ color: t.text }}>
                    {isDragging ? "Lepaskan di sini" : "Drag & drop file di sini, atau klik untuk pilih"}
                  </div>
                  <div className="text-xs mt-1" style={{ color: t.textMuted }}>Format .xlsx</div>
                </>
              ) : (
                <div className="flex items-center gap-3 text-left">
                  <div
                    style={{
                      width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                      background: t.green.bg, border: `1px solid ${t.green.border}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <FileSpreadsheet size={16} color={t.green.text} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate" style={{ color: t.text }}>{selectedFile.name}</div>
                    <div className="text-xs" style={{ color: t.textMuted, fontFamily: FONT_MONO }}>
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
                    style={{
                      width: 26, height: 26, borderRadius: 7, flexShrink: 0, cursor: "pointer",
                      background: t.red.bg, border: `1px solid ${t.red.border}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <X size={12} color={t.red.text} />
                  </button>
                </div>
              )}
            </div>
            <input ref={fileInputRef} type="file" accept=".xlsx,.xlsm" className="hidden" onChange={onFileChange} />

            <FormGroup label="Regional" theme={theme}>
            {allRegionals.length === 0 ? (
              <div className="text-xs" style={{ color: t.textMuted }}>Memuat regional...</div>
            ) : (
              <select
                value={manualRegional}
                onChange={(e) => setManualRegional(e.target.value)}
                className="w-full px-3 py-2 border rounded-md text-sm outline-none"
                style={{ backgroundColor: t.inputBg, borderColor: t.borderInput, color: t.text }}
              >
                <option value="">— Pilih regional —</option>
                {allRegionals.map((r) => (
                  <option key={r.id} value={r.id}>{r.name || r.id}</option>
                ))}
              </select>
            )}
          </FormGroup>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-md text-sm font-medium"
              style={{ backgroundColor: t.gray.bg, color: t.text, border: `1px solid ${t.border}` }}
            >
              {selectedFile ? "Ganti File" : "Pilih File"}
            </button>
            <button
              onClick={handleUpload}
              disabled={!selectedFile || !manualRegional || uploading}
              className="px-4 py-2 rounded-md text-sm font-medium text-white transition-colors flex items-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: "#2563eb", border: "none", cursor: (!selectedFile || !manualRegional || uploading) ? "not-allowed" : "pointer" }}
            >
              {uploading && <Spinner size={14} color="#fff" />}
              {uploading ? "Mengupload..." : "Upload"}
            </button>
          </div>
          </div>

          

          {/* Search */}
          <input
            type="text"
            placeholder="Cari no. AP / perwakilan / brand / program..."
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            className="w-full px-3 py-2 border rounded-md text-sm outline-none"
            style={{ backgroundColor: t.inputBg, borderColor: t.borderInput, color: t.text }}
          />

          {listError && (
            <div className="p-3 rounded-md text-sm border" style={{ backgroundColor: t.red.bg, color: t.red.text, borderColor: t.red.border }}>
              {listError}
            </div>
          )}

          {/* List: card di mobile/tablet, tabel di desktop */}
          {loadingList ? (
            <div
              className="border rounded-md flex flex-col items-center justify-center gap-3 py-10"
              style={{ borderColor: t.border, backgroundColor: t.cardbg, color: t.textSub }}
            >
              <Spinner size={28} color={t.blue.text} />
              <span>Memuat data...</span>
            </div>
          ) : items.length === 0 ? (
            <div
              className="border rounded-md py-10 text-center"
              style={{ borderColor: t.border, backgroundColor: t.cardbg, color: t.textMuted }}
            >
              Belum ada data. Upload file Action Plan untuk mulai.
            </div>
          ) : isMobile ? (
            <div className="flex flex-col gap-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="group rounded-xl border p-4 flex flex-col gap-3 shadow-sm hover:shadow-md transition-all duration-200 ease-in-out"
                  style={{ borderColor: t.border, backgroundColor: t.cardbg }}
                >
                  {/* HEADER: Badge Brand & No Action Plan */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div 
                        className="text-xs font-semibold tracking-wider uppercase mb-1" 
                        style={{ color: t.textSub }}
                      >
                        {item.no_action_plan || "-"}
                      </div>
                      {/* Nama Program dijadikan fokus utama */}
                      <h3 
                        className="text-base font-bold leading-tight line-clamp-2" 
                        style={{ color: t.text }}
                      >
                        {item.nama_program || "-"}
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
                      {item.brand || "-"}
                    </span>
                  </div>

                  {/* BODY: Perwakilan Agen */}
                  <div className="flex items-center gap-2 text-sm" style={{ color: t.textSub }}>
                    <Landmark size={14} className="opacity-70 shrink-0" />
                    <span className="truncate">{item.perwakilan_agen || "-"}</span>
                  </div>

                  {/* DIVIDER */}
                  <hr className="border-t border-dashed my-1" style={{ borderColor: t.border }} />

                  {/* FOOTER INFO: Tanggal & Biaya */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: t.textSub }}>
                      <Calendar size={14} className="opacity-70 shrink-0" />
                      <span>
                        {formatDate(item.tgl_mulai)} <span className="mx-1 opacity-50">→</span> {formatDate(item.tgl_selesai) || "-"}
                      </span>
                    </div>
                    <div className="text-sm font-bold" style={{ color: t.text }}>
                      {formatRupiah(item.total_biaya)}
                    </div>
                  </div>

                  {/* ACTIONS: Tombol Detail & Hapus */}
                  <div className="flex items-center justify-end gap-2 pt-2 mt-1">
                    <button
                      onClick={() => openDetail(item.id)}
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
                    <button
                      onClick={() => setDeleteId(item.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold hover:opacity-80 transition-opacity focus:ring-2 focus:ring-offset-1 focus:outline-none"
                      style={{ 
                        color: t.red.text, 
                        backgroundColor: 'transparent',
                        border: `1px solid ${t.red.text}`, 
                        cursor: 'pointer' 
                      }}
                    >
                      <Trash2 size={14} /> Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Table
  theme={theme}
  maxHeight="120vh"
  data={sortedItems}
  columns={columns}
  rowKey={(row) => String(row.id)}
  sortBy={sortBy}
  sortOrder={sortOrder}
  onSort={handleSort}
/>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm flex-wrap gap-2" style={{ color: t.textSub }}>
            <span>
              Halaman {page} dari {totalPages} ({total} data)
            </span>
            <div className="flex gap-2">
              <button
                className="px-3 py-1 border rounded-md disabled:opacity-40 transition-colors"
                style={{ borderColor: t.border, backgroundColor: t.cardbg, color: t.text }}
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Sebelumnya
              </button>
              <button
                className="px-3 py-1 border rounded-md disabled:opacity-40 transition-colors"
                style={{ borderColor: t.border, backgroundColor: t.cardbg, color: t.text }}
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </button>
            </div>
          </div>
        </>
      )}

      {/* Detail / Edit halaman penuh (bukan modal) */}
      {selectedId && (
        <div
          className=" rounded-2xl overflow-hidden shadow-sm flex flex-col"
          style={{ backgroundColor: t.contentBg, border: `1px solid ${t.border}`, minHeight: 'calc(100vh - 16px)' }}
        >
          {/* Header */}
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
              {!isMobile && <img src="logo-cgkn.png" alt="CGKN" width={20} height={20}/>}
              <div className="min-w-0">
                <h2 className="text-base font-semibold truncate" style={{ color: t.text }}>
                  {loadingDetail || !detail ? "Memuat detail..." : (detail.nama_program || "Detail Action Plan")}
                </h2>
                {!loadingDetail && detail && (
                  <div className="flex items-center gap-2 mt-0.5 text-xs" style={{ color: t.textMuted, fontFamily: 'IBM Plex Mono,monospace' }}>
                    <span>{detail.no_action_plan || "-"}</span>
                    <span style={{ opacity: 0.5 }}>•</span>
                    <span className="truncate">{detail.brand || "-"}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Tombol Tab Action Plan / Evaluasi */}
            {!loadingDetail && detail && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDetailPage("ap")}
                  className="cursor-pointer"
                  style={{
                    padding: '6px 14px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    border: `1px solid ${detailPage === "ap" ? t.emerald.text : t.border}`,
                    background: detailPage === "ap" ? t.emerald.bg : 'transparent',
                    color: detailPage === "ap" ? t.emerald.text : t.textSub,
                  }}
                >
                  Detail Program
                </button>
                <button
                  onClick={() => setDetailPage("evaluasi")}
                  className="cursor-pointer"
                  style={{
                    padding: '6px 14px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    border: `1px solid ${detailPage === "evaluasi" ? t.emerald.text : t.border}`,
                    background: detailPage === "evaluasi" ? t.emerald.bg : 'transparent',
                    color: detailPage === "evaluasi" ? t.emerald.text : t.textSub,
                  }}
                >
                  Evaluasi
                </button>
              </div>
            )}
          </div>

          {/* Section nav */}
          {!loadingDetail && detail && (
            <div
              className="shrink-0 flex gap-1.5 overflow-x-auto px-4 py-2"
              style={{ backgroundColor: t.headerbg, borderBottom: `1px solid ${t.border}`, WebkitOverflowScrolling: "touch" }}
            >
              {/* {DETAIL_SECTIONS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => scrollToSection(s.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                  style={{ backgroundColor: t.chipSlate.bg, color: t.chipSlate.text, border: `1px solid ${t.chipSlate.border}` }}
                >
                  {s.label}
                </button>
              ))} */}
            </div>
          )}

          <div>
            {/* Scrollable body */}
            {!loadingDetail && detail && (
              detailPage === "ap" ? (
                <ExcelReplicaBody
                  loadingDetail={loadingDetail}
                  detail={detail}
                  saveError={saveError}
                  editForm={editForm}
                  setEditForm={setEditForm}
                  handleTableChange={handleTableChange}
                  formatRupiah={formatRupiah}
                  modalScrollRef={modalScrollRef}
                  isMobile={isMobile}
                />
              ) : (
                <EvaluasiReplicaBody
                  loadingDetail={loadingDetail}
                  detail={detail}
                  editForm={editForm}
                  setEditForm={setEditForm}
                  formatRupiah={formatRupiah}
                  modalScrollRef={modalScrollRef}
                  isMobile={isMobile}
                />
              )
            )}
          </div>

          {/* Sticky footer */}
          {!loadingDetail && detail && (
            <div
              className="shrink-0 px-3 sm:px-5 py-3 flex items-center justify-between gap-2 flex-wrap"
              style={{ backgroundColor: t.headerbg, borderTop: `1px solid ${t.border}`, boxShadow: '0 -2px 12px rgba(0,0,0,0.06)' }}
            >
              <span className="text-xs truncate w-full sm:w-auto order-3 sm:order-1" style={{ color: t.textMuted }}>
                {detail.source_filename ? `Sumber file: ${detail.source_filename}` : ""}
              </span>
              <div className="flex items-center gap-2 ml-auto flex-wrap order-2 w-full sm:w-auto justify-end">
                <button
                  onClick={closeDetail}
                  disabled={saving}
                  className="px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: t.gray.bg, color: t.text, border: `1px solid ${t.border}` }}
                >
                  Kembali
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-4 sm:px-5 py-2 bg-blue-600 text-white text-xs sm:text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {saving && <Spinner size={16} />}
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Komponen Modal Konfirmasi Delete */}
      <ConfirmModal
        open={deleteId !== null}
        title="Hapus Action Plan"
        message="Apakah kamu yakin ingin menghapus action plan ini? Data tidak bisa dikembalikan."
        confirmLabel="Hapus Data"
        danger={true}
        theme={currentTheme}
        onConfirm={executeDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}

// ---------- Small reusable pieces ----------

function Field({
  label,
  value,
  onChange,
  fullWidth,
  theme = "light",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  fullWidth?: boolean;
  theme?: Theme;
}) {
  const t = tk[theme];
  return (
    <div className={fullWidth ? "md:col-span-2" : ""}>
      <FormGroup label={label} theme={theme}>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 border rounded-md text-sm transition-colors outline-none focus:ring-1"
          style={{
            backgroundColor: t.inputBg,
            borderColor: t.borderInput,
            color: t.text,
          }}
        />
      </FormGroup>
    </div>
  );
}