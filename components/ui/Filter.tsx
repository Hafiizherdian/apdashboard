'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Search, X } from 'lucide-react';
import { tk, Theme } from '../layout/share';

interface RegionalOpt {
  id: string;
  name: string;
}

function FilterSelect({ label, accentColor = '#3b82f6', value, onChange, children, theme, fullWidth, compact }: {
  label: string; accentColor?: string; value: string | number;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode; theme: Theme; fullWidth?: boolean; compact?: boolean;
}) {
  const t = tk[theme];
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', border: `1px solid ${t.inputBorder}`, borderRadius: compact ? 6 : 8, overflow: 'hidden', flex: fullWidth ? '1 1 auto' : undefined, minWidth: 0, flexShrink: compact ? 0 : undefined }}>
      <span style={{ padding: compact ? '4px 7px' : '6px 10px', fontSize: compact ? 9 : 10, fontFamily: 'IBM Plex Mono,monospace', textTransform: 'uppercase', letterSpacing: '.07em', fontWeight: 600, color: accentColor, background: `${accentColor}18`, borderRight: `1px solid ${t.inputBorder}`, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', flexShrink: 0 }}>{label}</span>
      <select value={value} onChange={onChange} style={{ background: t.selectBg, border: 'none', outline: 'none', padding: compact ? '4px 7px' : '6px 10px', fontSize: compact ? 11 : 12, fontFamily: 'IBM Plex Mono,monospace', color: t.text, cursor: 'pointer', flex: 1, minWidth: 0, appearance: 'none', width: compact ? 'auto' : '100%' }}>
        {children}
      </select>
    </div>
  );
}

export interface ActionPlanFilterState {
  regional: string;
  area: string;
  kategori: string;
  brand: string;
  status: string;
  search: string;
}

export const DEFAULT_AP_FILTER_STATE: ActionPlanFilterState = {
  regional: 'all', area: 'all', kategori: 'all', brand: 'all', status: 'all', search: '',
};

// Opsi dinamis yang di-fetch dari /api/action-plan/filter-options
export interface ActionPlanFilterOptions {
  area: string[];
  kategori: string[];
  brand: string[];
  status: string[];
}

export const EMPTY_AP_FILTER_OPTIONS: ActionPlanFilterOptions = {
  area: [], kategori: [], brand: [], status: [],
};

/**
 * Ubah ActionPlanFilterState jadi URLSearchParams siap-pakai,
 * cuma masukin filter yang bukan "all".
 * Catatan: filter `regional` baru dikirim ke API kalau backend
 * (route /api/action-plan) sudah mendukung filter berdasarkan regional_id.
 */
export function filterStateToParams(filters: ActionPlanFilterState): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.regional !== 'all') params.regional = filters.regional;
  if (filters.area !== 'all') params.area = filters.area;
  if (filters.kategori !== 'all') params.kategori = filters.kategori;
  if (filters.brand !== 'all') params.brand = filters.brand;
  if (filters.status !== 'all') params.status = filters.status;
  if (filters.search.trim()) params.search = filters.search.trim();
  return params;
}

// ===== Filter bersama: bertahan saat pindah halaman & refresh (per tab browser) =====
const STORAGE_KEY = 'ap-filters';
const listeners = new Set<() => void>();
let current: ActionPlanFilterState | null = null;

function getFilters(): ActionPlanFilterState {
  if (current) return current;
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}');
    current = { ...DEFAULT_AP_FILTER_STATE, ...saved };
  } catch {
    current = DEFAULT_AP_FILTER_STATE;
  }
  return current!;
}

function setFilters(next: ActionPlanFilterState) {
  current = next;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage diblokir: filter tetap tersimpan di memori */
  }
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};
const noopSubscribe = () => () => {};

/**
 * Pengganti useState untuk filter action plan.
 * `ready` false selama hydration, jadi tunggu dulu sebelum fetch.
 */
export function useActionPlanFilters() {
  const filters = useSyncExternalStore(subscribe, getFilters, () => DEFAULT_AP_FILTER_STATE);
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return [filters, setFilters, ready] as const;
}

const SEARCH_DELAY = 400;

/** Input search; onChange baru dipanggil setelah user berhenti mengetik. */
function FilterSearch({ value, onChange, theme, compact }: {
  value: string; onChange: (v: string) => void; theme: Theme; compact?: boolean;
}) {
  const t = tk[theme];
  const [draft, setDraft] = useState(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // sinkron kalau value diubah dari luar (mis. reset filter)
  useEffect(() => setDraft(value), [value]);

  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => onChangeRef.current(draft), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [draft, value]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, border: `1px solid ${t.text}`, borderRadius: compact ? 6 : 8, padding: compact ? '0 7px' : '0 10px', background: t.selectBg, flex: compact ? '1 0 220px' : undefined, minWidth: 0 }}>
      <Search size={13} color='#93C47D' aria-hidden style={{ flexShrink: 0 }} />
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') onChangeRef.current(draft); }}
        placeholder="Cari no. AP / area / brand / program..."
        aria-label="Cari action plan"
        style={{ flex: 1, minWidth: 0, width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: compact ? '4px 0' : '7px 0', fontSize: compact ? 11 : 12, fontFamily: 'IBM Plex Mono,monospace', color: t.text }}
      />
      {draft && (
        <button
          type="button"
          onClick={() => { setDraft(''); onChangeRef.current(''); }}
          aria-label="Hapus pencarian"
          style={{ display: 'flex', background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: t.text, flexShrink: 0 }}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}

function ActionPlanFilterBar({
  value,
  onChange,
  options,
  theme,
  isMobile,
  sticky = true,
  stickyTop = 0,
  edgeToEdge = true,
  bleedTop = true,
  inset = 20,
}: {
  value: ActionPlanFilterState;
  onChange: (next: ActionPlanFilterState) => void;
  options: ActionPlanFilterOptions;
  theme: Theme;
  isMobile?: boolean;
  // Aktifkan/nonaktifkan sticky di desktop. Default: true.
  sticky?: boolean;
  // Jarak dari atas viewport saat nempel (isi kalau ada header/topbar lain
  // di atas filter bar ini, supaya tidak numpuk / ketutup).
  stickyTop?: number;
  // Master switch untuk bleed horizontal (kiri-kanan). Kalau true (default),
  // di desktop bar ini "membatalkan" padding parent secara horizontal pakai
  // negative margin, sehingga full-width nempel ke sidebar & tepi kanan layar.
  edgeToEdge?: boolean;
  // Kontrol bleed vertikal (atas) SECARA TERPISAH dari horizontal. Set true
  // HANYA kalau filter bar ini adalah elemen paling atas / langsung nempel
  // di padding-top container (spt di Overview.tsx). Kalau ada elemen lain
  // di atasnya (mis. box upload), set false — supaya tidak overlap/numpuk.
  bleedTop?: boolean;
  // Besarnya padding parent yang mau dibatalkan secara horizontal. HARUS
  // dijumlah dari SEMUA layer padding di atasnya, contoh: <main padding:20>
  // + <div className="p-2"> (8px) => inset={28}, bukan cuma 20.
  inset?: number;
}) {
  const t = tk[theme];
  const set = (key: keyof ActionPlanFilterState) =>
    (e: React.ChangeEvent<HTMLSelectElement>) => onChange({ ...value, [key]: e.target.value });
  const setSearch = (search: string) => onChange({ ...value, search });

  const [regionalOptions, setRegionalOptions] = useState<RegionalOpt[]>([]);

  useEffect(() => {
    fetch('/api/regionals')
      .then((res) => res.json())
      .then((json) => setRegionalOptions(json?.data?.regionals ?? []))
      .catch((err) => console.error('Gagal ambil regional:', err));
  }, []);

  // Sticky cuma aktif di desktop. Di mobile dibiarkan mengalir normal
  // (nav-nya di bawah, layar sempit, sticky di atas malah makan tempat).
  const isSticky = sticky && !isMobile;
  const isBleedX = edgeToEdge && !isMobile;
  const isBleedTop = edgeToEdge && bleedTop && !isMobile;

  // ===== DESKTOP: navbar tipis satu baris, nempel di atas =====
  if (!isMobile) {
    return (
      <div
        style={{
          background: t.cardbg,
          borderBottom: `1px solid ${t.borderCard}`,
          padding: isBleedX ? `8px ${16 + inset}px` : '8px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'nowrap',
          overflowX: 'auto',
          ...(isBleedX ? { marginLeft: -inset, marginRight: -inset } : null),
          ...(isBleedTop ? { marginTop: -inset } : null),
          ...(isSticky
            ? {
                position: 'sticky' as const,
                top: stickyTop,
                zIndex: 30,
                boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
              }
            : null),
        }}
      >
        

        <FilterSelect label="Regional" accentColor="#10b981" value={value.regional} onChange={set('regional')} theme={theme} compact>
          <option value="all" style={{ background: t.inputBg }}>Semua Regional</option>
          {regionalOptions.map((r) => (
            <option key={r.id} value={r.id} style={{ background: t.inputBg }}>{r.name}</option>
          ))}
        </FilterSelect>

        <FilterSelect label="Area" accentColor="#f59e0b" value={value.area} onChange={set('area')} theme={theme} compact>
          <option value="all" style={{ background: t.inputBg }}>Semua Area</option>
          {options.area.map((a) => <option key={a} value={a} style={{ background: t.inputBg }}>{a}</option>)}
        </FilterSelect>

        <FilterSelect label="Kategori" accentColor="#8b5cf6" value={value.kategori} onChange={set('kategori')} theme={theme} compact>
          <option value="all" style={{ background: t.inputBg }}>Semua Kategori</option>
          {options.kategori.map((c) => <option key={c} value={c} style={{ background: t.inputBg }}>{c}</option>)}
        </FilterSelect>

        <FilterSelect label="Brand" accentColor="#ef4444" value={value.brand} onChange={set('brand')} theme={theme} compact>
          <option value="all" style={{ background: t.inputBg }}>Semua Brand</option>
          {options.brand.map((b) => <option key={b} value={b} style={{ background: t.inputBg }}>{b}</option>)}
        </FilterSelect>

        <FilterSelect label="Status" accentColor="#3b82f6" value={value.status} onChange={set('status')} theme={theme} compact>
          <option value="all" style={{ background: t.inputBg }}>Semua Status</option>
          {options.status.map((s) => <option key={s} value={s} style={{ background: t.inputBg }}>{s}</option>)}
        </FilterSelect>

        <FilterSearch value={value.search} onChange={setSearch} theme={theme} compact />
      </div>
    );
  }

  // ===== MOBILE: tetap card besar dengan label, grid 2 kolom =====
  return (
    <div style={{ background: t.cardbg, border: `1px solid ${t.borderCard}`, borderRadius: 13, padding: 14 }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: t.textMuted, fontFamily: 'IBM Plex Mono,monospace', textTransform: 'uppercase', letterSpacing: '.08em', display: 'block', marginBottom: 8 }}>
        Filter Data
      </span>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignItems: 'center' }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <FilterSearch value={value.search} onChange={setSearch} theme={theme} />
        </div>

        <FilterSelect label="Regional" accentColor="#10b981" value={value.regional} onChange={set('regional')} theme={theme} fullWidth>
          <option value="all" style={{ background: t.inputBg }}>Semua Regional</option>
          {regionalOptions.map((r) => (
            <option key={r.id} value={r.id} style={{ background: t.inputBg }}>{r.name}</option>
          ))}
        </FilterSelect>

        <FilterSelect label="Area" accentColor="#f59e0b" value={value.area} onChange={set('area')} theme={theme} fullWidth>
          <option value="all" style={{ background: t.inputBg }}>Semua Area</option>
          {options.area.map((a) => <option key={a} value={a} style={{ background: t.inputBg }}>{a}</option>)}
        </FilterSelect>

        <FilterSelect label="Kategori" accentColor="#8b5cf6" value={value.kategori} onChange={set('kategori')} theme={theme} fullWidth>
          <option value="all" style={{ background: t.inputBg }}>Semua Kategori</option>
          {options.kategori.map((c) => <option key={c} value={c} style={{ background: t.inputBg }}>{c}</option>)}
        </FilterSelect>

        <FilterSelect label="Brand" accentColor="#ef4444" value={value.brand} onChange={set('brand')} theme={theme} fullWidth>
          <option value="all" style={{ background: t.inputBg }}>Semua Brand</option>
          {options.brand.map((b) => <option key={b} value={b} style={{ background: t.inputBg }}>{b}</option>)}
        </FilterSelect>

        <div style={{ gridColumn: '1 / -1' }}>
          <FilterSelect label="Status" accentColor="#3b82f6" value={value.status} onChange={set('status')} theme={theme} fullWidth>
            <option value="all" style={{ background: t.inputBg }}>Semua Status</option>
            {options.status.map((s) => <option key={s} value={s} style={{ background: t.inputBg }}>{s}</option>)}
          </FilterSelect>
        </div>
      </div>
    </div>
  );
}

export { FilterSelect, FilterSearch, ActionPlanFilterBar };