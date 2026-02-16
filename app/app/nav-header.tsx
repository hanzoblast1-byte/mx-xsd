'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';

const navItems = [
  { href: '/', label: 'Validator', icon: '\u26A1' },
  { href: '/viewer', label: 'XSD Viewer', icon: '\uD83D\uDD0D' },
  { href: '/editor', label: 'Editor', icon: '\uD83D\uDCDD' },
];

export function NavHeader() {
  const pathname = usePathname();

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
    </nav>
  );
}
