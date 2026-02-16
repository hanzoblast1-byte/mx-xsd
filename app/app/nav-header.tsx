'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const navItems = [
  { href: '/', label: 'Validator', icon: '\u26A1' },
  { href: '/viewer', label: 'XSD Viewer', icon: '\uD83D\uDD0D' },
  { href: '/editor', label: 'Editor', icon: '\uD83D\uDCDD' },
];

function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const stored = localStorage.getItem('theme') as 'dark' | 'light' | null;
    const initial = stored || 'dark';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  };

  return { theme, toggle };
}

export function NavHeader() {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();

  return (
    <nav className="nav-header">
      <div className="nav-logo">
        <svg viewBox="0 0 28 28" fill="none">
          <rect x="2" y="2" width="24" height="24" rx="6" stroke="url(#ng)" strokeWidth="2" />
          <path d="M8 14l4 4 8-8" stroke="url(#ng)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <defs>
            <linearGradient id="ng" x1="0" y1="0" x2="28" y2="28">
              <stop stopColor="#6366f1" />
              <stop offset="1" stopColor="#06b6d4" />
            </linearGradient>
          </defs>
        </svg>
        <span className="nav-title">ISO 20022 Tools</span>
      </div>
      <div className="nav-links">
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link${pathname === item.href ? ' active' : ''}`}
          >
            <span className="nav-link-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </div>
      <div className="theme-toggle-wrapper">
        <button
          className="theme-toggle"
          onClick={toggle}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          <div className="theme-toggle-track">
            <span className="theme-toggle-icon moon">🌙</span>
            <span className="theme-toggle-icon sun">☀️</span>
            <div className="theme-toggle-thumb" />
          </div>
        </button>
      </div>
    </nav>
  );
}
