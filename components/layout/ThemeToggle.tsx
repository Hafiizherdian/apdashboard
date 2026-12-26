'use client';

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { tk, Theme } from "./share";

interface ThemeToggleProps {
  theme: Theme;
  setTheme: (t: Theme) => void;
  /** Tombol lebih besar (44px) untuk layar sentuh */
  compact?: boolean;
}

type Preference = 'light' | 'dark' | 'system';

// Sengaja beda key dari "theme" supaya tidak bentrok dengan penyimpanan di parent
const STORAGE_KEY = 'theme-preference';
const MENU_WIDTH = 160;
const MENU_HEIGHT = 116;

const OPTIONS: { id: Preference; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Terang', Icon: Sun },
  { id: 'dark', label: 'Gelap', Icon: Moon },
  { id: 'system', label: 'Sistem', Icon: Monitor },
];

function readPreference(): Preference | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : null;
  } catch {
    return null;
  }
}

const systemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

function ThemeToggle({ theme, setTheme, compact = false }: ThemeToggleProps) {
  const t = tk[theme];
  const [menu, setMenu] = useState<{ top: number; left: number; selected: Preference } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = menu !== null;

  // Mode "Sistem": ikuti pengaturan OS
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      if (readPreference() === 'system' && systemTheme() !== theme) setTheme(systemTheme());
    };
    apply();
    mql.addEventListener('change', apply);
    return () => mql.removeEventListener('change', apply);
  }, [theme, setTheme]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const close = () => setMenu(null);
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  const closeAndRefocus = () => {
    setMenu(null);
    triggerRef.current?.focus();
  };

  const toggleMenu = () => {
    if (open) return setMenu(null);
    const r = triggerRef.current!.getBoundingClientRect();
    // rata kanan & ke bawah; dibalik kalau ruangnya tidak cukup
    const below = r.bottom + 4 + MENU_HEIGHT <= window.innerHeight;
    setMenu({
      top: below ? r.bottom + 4 : r.top - 4 - MENU_HEIGHT,
      left: r.right - MENU_WIDTH >= 8 ? r.right - MENU_WIDTH : r.left,
      selected: readPreference() ?? theme,
    });
  };

  const select = (pref: Preference) => {
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      /* abaikan jika storage diblokir */
    }
    setTheme(pref === 'system' ? systemTheme() : pref);
    closeAndRefocus();
  };

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      return closeAndRefocus();
    }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const items = Array.from(menuRef.current!.querySelectorAll('button'));
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(i + step + items.length) % items.length].focus();
  };

  const size = compact ? 44 : 32;
  const TriggerIcon = theme === 'dark' ? Moon : Sun;

  return (
    <>
      <style>{`
        .theme-trigger { background: transparent; }
        .theme-trigger:hover, .theme-trigger[aria-expanded="true"], .theme-item:hover, .theme-item:focus-visible { background: ${t.rowHover}; }
        .theme-trigger:focus-visible { outline: 2px solid ${t.blue.text}; outline-offset: 1px; }
        .theme-item { background: transparent; outline: none; }
      `}</style>

      <button
        ref={triggerRef}
        type="button"
        className="theme-trigger"
        onClick={toggleMenu}
        aria-label="Ganti tema"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Ganti tema"
        style={{
          width: size, height: size, borderRadius: 8, border: 0, color: t.text, cursor: 'pointer',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}
      >
        <TriggerIcon size={compact ? 20 : 16} />
      </button>

      {menu && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label="Pilih tema"
          onKeyDown={onMenuKeyDown}
          style={{
            position: 'fixed', top: menu.top, left: menu.left, width: MENU_WIDTH, zIndex: 1000,
            padding: 4, borderRadius: 12, boxSizing: 'border-box',
            background: t.cardbg, border: `1px solid ${t.border}`, boxShadow: t.shadowCard,
          }}
        >
          {OPTIONS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={menu.selected === id}
              className="theme-item"
              onClick={() => select(id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: 36, padding: '0 8px',
                border: 0, borderRadius: 8, color: t.text, fontSize: 13, textAlign: 'left', cursor: 'pointer',
              }}
            >
              <Icon size={16} color={t.textMuted} />
              <span style={{ flex: 1 }}>{label}</span>
              {menu.selected === id && <Check size={14} color={t.blue.text} />}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

export { ThemeToggle };