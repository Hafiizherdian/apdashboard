'use client';

import React, { useId, useRef } from 'react';
import { tk, Theme } from '@/components/layout/share';

interface FolderTabsProps<K extends string> {
  tabs: { id: K; label: string }[];
  value: K;
  onChange: (id: K) => void;
  theme: Theme;
  ariaLabel?: string;
}

const HEIGHT = 40;
const CAP = 30;

/** Sisi miring tab dengan sudut atas membulat, lengkap dengan garis tepi luarnya */
function Cap({ line, flip }: { line: string; flip?: boolean }) {
  return (
    <svg
      width={CAP} height={HEIGHT} viewBox={`0 0 ${CAP} ${HEIGHT}`} aria-hidden
      style={{
        display: 'block', flexShrink: 0, fill: 'var(--tab-bg)',
        transform: flip ? 'scaleX(-1)' : undefined,
        // tumpang 1px supaya tidak ada celah tipis dengan bagian tengah
        margin: flip ? '0 0 0 -1px' : '0 -1px 0 0',
      }}
    >
      <path d="M0 40 L18 7 Q22 0 30 0 L30 40 Z" />
      {/* garis tepi: sisi miring + atas, bagian bawah dibiarkan terbuka */}
      <path d="M0.5 40 L18.4 7.2 Q22 0.5 30 0.5" fill="none" stroke={line} strokeWidth={1} />
    </svg>
  );
}

export function FolderTabs<K extends string>({ tabs, value, onChange, theme, ariaLabel }: FolderTabsProps<K>) {
  const t = tk[theme];
  const root = `ftabs-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + tabs.length) % tabs.length;
    refs.current[next]?.focus();
    onChange(tabs[next].id);
  };

  return (
    <div className={root} role="tablist" aria-label={ariaLabel}>
      <style>{`
        .${root} { display: flex; align-items: flex-end; overflow-x: auto; padding: 6px 16px 0; border-bottom: 3px solid ${t.text}; }
        .${root} button { --tab-bg: color-mix(in srgb, ${t.text} 5%, ${t.cardbg}); position: relative; z-index: 0; display: flex; flex-shrink: 0; padding: 0; border: 0; background: none; color: ${t.textSub}; cursor: pointer; filter: drop-shadow(0 -1px 3px rgba(0,0,0,0.14)); }
        .${root} button + button { margin-left: -14px; }
        .${root} button:hover { color: ${t.text}; }
        .${root} button[aria-selected="true"] { --tab-bg: ${t.text}; z-index: 1; color: ${t.cardbg}; }
        .${root} button > span { display: flex; align-items: center; height: ${HEIGHT}px; padding: 0 12px; background: var(--tab-bg); font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; white-space: nowrap; box-sizing: border-box; border-top: 1px solid ${t.text}; }
        .${root} button:focus-visible { outline: none; }
        .${root} button:focus-visible > span { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 2px; }
      `}</style>
      {tabs.map((tab, i) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={el => { refs.current[i] = el; }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={e => onKeyDown(e, i)}
          >
            <Cap line={t.text} />
            <span>{tab.label}</span>
            <Cap line={t.text} flip />
          </button>
        );
      })}
    </div>
  );
}

export default FolderTabs;