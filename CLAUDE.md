# ISO 20022 Tools — Next.js

ISO 20022 XML validator, XSD schema browser, and XML editor built with Next.js, React, and TypeScript.

## Project Structure

```
mx-xsd/
├── CLAUDE.md                    # This file
├── validator.md                 # Feature specification
├── app/                         # Next.js application root
│   ├── app/
│   │   ├── layout.tsx           # Root layout (metadata, nav header, theme init script)
│   │   ├── nav-header.tsx       # Shared navigation + theme toggle (client)
│   │   ├── page.tsx             # Validator page — XML validation against XSD
│   │   ├── viewer/
│   │   │   └── page.tsx         # XSD Viewer — interactive tree + detail panel
│   │   ├── editor/
│   │   │   └── page.tsx         # XML Editor — side-by-side editor + problems panel
│   │   ├── globals.css          # Full design system (dark/light themes, glassmorphism)
│   │   ├── lib/
│   │   │   ├── xsd-parser.ts    # XSD parsing engine (TypeScript, DOMParser, client-side)
│   │   │   ├── xsd-files.ts     # Dropdown file list config (all 39 schemas)
│   │   │   └── schema-descriptions.ts  # Schema name → description lookup
│   │   └── api/
│   │       ├── schemas/
│   │       │   └── route.ts     # GET /api/schemas — list all schemas grouped
│   │       ├── validate/
│   │       │   └── route.ts     # POST /api/validate — validate XML against XSD
│   │       └── schema-details/
│   │           └── route.ts     # GET /api/schema-details?file= — parsed type system
│   ├── public/
│   │   └── xsd/                 # 39 ISO 20022 XSD schema files (static assets)
│   ├── package.json             # Next.js 16, React 19, TypeScript 5, fast-xml-parser
│   ├── tsconfig.json
│   └── next.config.ts
├── xsd/                         # Original XSD source files
├── index.html                   # Original vanilla HTML version
├── styles.css                   # Original CSS
├── xsd-parser.js                # Original parser (vanilla JS)
└── xsd-viewer.js                # Original viewer (vanilla JS)
```

## Tech Stack

- **Next.js 16** with App Router
- **React 19** (client components with `'use client'`)
- **TypeScript** with strict types for all XSD data structures
- **fast-xml-parser** — server-side XML/XSD parsing for validation API
- **CSS** — global stylesheet, no Tailwind, no CSS modules
- **Fonts** — Inter (UI) + JetBrains Mono (code) via Google Fonts CDN

## Dev Commands

```bash
cd app
npm install          # Install dependencies
npm run dev          # Start dev server (http://localhost:3000)
npm run build        # Production build
npm run start        # Serve production build
npm run lint         # Run ESLint
```

## Pages

| Route | Page | Description |
|-------|------|-------------|
| `/` | Validator | XML validation against XSD with schema sidebar, error reporting |
| `/viewer` | XSD Viewer | Interactive tree view + detail panel for exploring schema structure |
| `/editor` | Editor | Side-by-side XML editor with line numbers, inline error highlighting |

## API Routes

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/schemas` | GET | List all 39 XSD schemas grouped by category |
| `/api/validate` | POST | Validate XML against a selected XSD schema |
| `/api/schema-details` | GET | Return parsed XSD type system as JSON |

## Architecture

- **`nav-header.tsx`** — Shared navigation with pill-style links for all 3 pages. Includes `useTheme()` hook and theme toggle button. Persists theme preference to `localStorage`.
- **`page.tsx` (Validator)** — Schema sidebar (grouped, filterable), XML textarea/upload, validation results with status banner, stats, and error list. Calls `POST /api/validate`.
- **`viewer/page.tsx`** — Tree view (left 42%) + detail panel (right 58%). Client-side `XSDParser` for tree building. Dropdown selector, search, keyboard nav, breadcrumbs.
- **`editor/page.tsx`** — Toolbar with schema select + action buttons. Left pane: textarea with line number gutter and error line markers. Right pane: clickable problems list. Error-to-line mapping via tag search.
- **`xsd-parser.ts`** — Pure data module. `XSDParser` class parses XSD XML via `DOMParser` and builds a typed tree. Exported types: `TreeNode`, `TypeInfo`, `ComplexTypeInfo`, `SimpleTypeInfo`.
- **`xsd-files.ts`** — Static config for the file dropdown (grouped by message family).
- **`schema-descriptions.ts`** — Lookup table mapping schema messageId to human-readable description.
- **`api/validate/route.ts`** — Validation engine using `fast-xml-parser`. Checks: well-formedness, root element, namespace, structural (required elements, cardinality, choice groups, unknown elements), data types (pattern, length, enum, numeric, date, boolean), attributes.
- **`globals.css`** — Dark and light themes via CSS custom properties and `[data-theme="light"]` selector. 80+ color tokens extracted into variables. Indigo/cyan accent palette, glassmorphism effects. Theme toggle button styles with animated sliding thumb.
- **`layout.tsx`** — Inline `<script>` reads `localStorage('theme')` before React hydrates to prevent flash of wrong theme. Uses `suppressHydrationWarning` on `<html>`.

## Key Features

- Three-page app with shared nav header
- **Dark/light theme toggle** with localStorage persistence and flash-prevention
- 39 pre-loaded ISO 20022 schemas (17 camt, 10 pacs, 12 pain)
- Server-side XML validation with detailed error reporting
- Interactive XSD tree viewer with keyboard navigation
- Side-by-side XML editor with inline error highlighting
- Schema auto-detection from XML namespace
- Sample XML message (pacs.008) for quick testing
- File upload and drag-and-drop support

## Theming

- **Default**: Dark theme (no `data-theme` attribute on `<html>`).
- **Light mode**: `data-theme="light"` on `<html>` switches all CSS variables to light values.
- **Persistence**: Theme choice saved in `localStorage('theme')` and restored on page load via inline script before hydration.
- **Toggle**: Pill-shaped button in nav header with 🌙/☀️ icons and animated sliding thumb.
- All 80+ color tokens are defined as CSS custom properties in `:root` (dark) and `[data-theme="light"]` (light).

## Adding New XSD Files

1. Place `.xsd` files in `app/public/xsd/`
2. Add entries to the file groups array in `app/app/lib/xsd-files.ts`
3. Add description to `app/app/lib/schema-descriptions.ts`
