# ISO 20022 XML Validator — Specification

## Overview

A Next.js web application for validating ISO 20022 XML messages against their official XSD schemas and exploring schema structure. The tool supports **39 schemas** across three ISO 20022 message families: **camt** (Cash Management), **pacs** (Payments Clearing & Settlement), and **pain** (Payments Initiation).

The application has three main modules:
1. **Validator** (`/`) — Validate XML messages against XSD schemas with detailed error reporting.
2. **XSD Viewer** (`/viewer`) — Browse and explore XSD schema structure with interactive tree and type list views.
3. **Editor** (`/editor`) — Side-by-side XML editor with inline error highlighting and click-to-jump navigation.

---

## Tech Stack

| Technology       | Purpose                          |
|------------------|----------------------------------|
| Next.js 16       | Full-stack React framework       |
| TypeScript       | Type-safe development            |
| fast-xml-parser  | XML and XSD parsing              |
| Vanilla CSS      | Dark-themed premium UI styling   |

---

## Project Structure

```
app/
├── public/
│   └── xsd/                          # 39 ISO 20022 XSD schema files
│       ├── camt.026.001.10.xsd
│       ├── camt.027.001.10.xsd
│       ├── ... (17 camt schemas)
│       ├── pacs.002.001.12.xsd
│       ├── ... (10 pacs schemas)
│       ├── pain.001.001.12.xsd
│       └── ... (12 pain schemas)
├── app/
│   ├── globals.css                   # Design system & styling (dark theme, glassmorphism)
│   ├── layout.tsx                    # Root layout with SEO metadata + nav header
│   ├── nav-header.tsx                # Shared navigation component (client)
│   ├── page.tsx                      # Validator page (client component)
│   ├── viewer/
│   │   └── page.tsx                  # XSD Viewer page (client component)
│   ├── editor/
│   │   └── page.tsx                  # Side-by-side editor (client component)
│   ├── lib/
│   │   ├── xsd-parser.ts            # XSD parsing engine (TypeScript, DOMParser)
│   │   ├── xsd-files.ts             # Dropdown file list config (all 39 schemas)
│   │   └── schema-descriptions.ts   # Schema name → description lookup table
│   └── api/
│       ├── schemas/
│       │   └── route.ts              # GET - List available XSD schemas
│       ├── schema-details/
│       │   └── route.ts              # GET - Parsed XSD type details
│       └── validate/
│           └── route.ts              # POST - Validate XML against XSD
├── package.json
├── tsconfig.json
└── next.config.ts
```

---

## API Endpoints

### `GET /api/schemas`

Returns all available XSD schemas grouped by category.

**Response:**
```json
{
  "schemas": [
    {
      "filename": "pacs.008.001.13.xsd",
      "name": "pacs.008.001.13",
      "category": "pacs",
      "messageId": "pacs.008",
      "version": "001.13",
      "description": "FI to FI Customer Credit Transfer"
    }
  ],
  "grouped": {
    "camt": [...],
    "pacs": [...],
    "pain": [...]
  }
}
```

### `POST /api/validate`

Validates an XML message against a selected XSD schema.

**Request Body:**
```json
{
  "xml": "<?xml version=\"1.0\"?>...",
  "schemaFile": "pacs.008.001.13.xsd"
}
```

**Response:**
```json
{
  "valid": true | false,
  "errors": [
    {
      "type": "error" | "warning",
      "path": "/Document/FIToFICstmrCdtTrf/GrpHdr/MsgId",
      "message": "Required element 'MsgId' is missing"
    }
  ],
  "stats": {
    "totalErrors": 0,
    "totalWarnings": 0,
    "elementsChecked": 171,
    "typesValidated": 87
  },
  "schemaInfo": {
    "targetNamespace": "urn:iso:std:iso:20022:tech:xsd:pacs.008.001.13",
    "rootElement": "Document",
    "rootType": "Document"
  }
}
```

### `GET /api/schema-details?file=<filename>`

Returns fully parsed XSD type system for a given schema file. Used by the XSD Viewer.

**Query Parameters:**
- `file` (required) — XSD filename, e.g. `pacs.008.001.13.xsd`

**Response:**
```json
{
  "targetNamespace": "urn:iso:std:iso:20022:tech:xsd:pacs.008.001.13",
  "rootElement": "Document",
  "rootType": "Document",
  "types": [
    {
      "name": "GroupHeader131",
      "kind": "complex",
      "elements": [
        { "name": "MsgId", "type": "Max35Text", "minOccurs": "1", "maxOccurs": "1", "required": true }
      ]
    },
    {
      "name": "Max35Text",
      "kind": "simple",
      "restriction": { "base": "xs:string", "minLength": 1, "maxLength": 35 }
    }
  ],
  "typeMap": { "GroupHeader131": { ... }, "Max35Text": { ... } },
  "totalComplexTypes": 97,
  "totalSimpleTypes": 74
}
```

---

## Validation Engine

The validation engine (`/api/validate/route.ts`) performs the following checks:

### 1. XML Well-formedness
- Parses the input XML and reports any syntax errors.

### 2. Root Element Check
- Verifies the presence of the `<Document>` root element (required for all ISO 20022 messages).

### 3. Namespace Verification
- Compares the XML `xmlns` attribute with the XSD `targetNamespace`.
- Reports a **warning** on mismatch.

### 4. Structural Validation (Complex Types)
- **Sequence elements**: Validates required elements (`minOccurs > 0`) are present.
- **Cardinality**: Checks `minOccurs` and `maxOccurs` constraints.
- **Choice groups**: Ensures exactly one of the choice elements is present.
- **Unknown elements**: Reports **warnings** for elements not defined in the schema.

### 5. Data Type Validation (Simple Types)
- **Pattern matching**: Validates values against regex patterns (e.g., BIC, IBAN, currency codes).
- **String length**: Checks `minLength` and `maxLength` constraints.
- **Enumerations**: Validates values against allowed enumeration lists.
- **Numeric constraints**: Checks `minInclusive`, `fractionDigits`, `totalDigits`.
- **Date/DateTime formats**: Validates `xs:date` (YYYY-MM-DD) and `xs:dateTime` (ISO 8601).
- **Boolean validation**: Checks valid boolean values (`true`, `false`, `1`, `0`).

### 6. Attribute Validation
- Validates required attributes (e.g., `Ccy` on currency amounts).
- Type-checks attribute values against their declared types.

---

## Supported Schemas

### Cash Management (camt) — 17 schemas
| Schema | Description |
|--------|-------------|
| camt.026.001.10 | Unable to Apply |
| camt.027.001.10 | Claim Non Receipt |
| camt.028.001.12 | Additional Payment Information |
| camt.029.001.13 | Resolution of Investigation |
| camt.030.001.06 | Notification of Case Assignment |
| camt.031.001.07 | Reject Investigation |
| camt.032.001.05 | Cancel Case Assignment |
| camt.033.001.07 | Request for Duplicate |
| camt.034.001.07 | Duplicate |
| camt.035.001.06 | Proprietary Format Investigation |
| camt.036.001.06 | Debit Authorisation Response |
| camt.037.001.10 | Debit Authorisation Request |
| camt.038.001.05 | Case Status Report Request |
| camt.039.001.06 | Case Status Report |
| camt.055.001.12 | Customer Payment Cancellation Request |
| camt.056.001.11 | FI to FI Payment Cancellation Request |
| camt.087.001.09 | Request to Modify Payment |

### Payments Clearing & Settlement (pacs) — 10 schemas
| Schema | Description |
|--------|-------------|
| pacs.002.001.12 | Payment Status Report |
| pacs.002.001.15 | Payment Status Report |
| pacs.003.001.11 | FI to FI Customer Direct Debit |
| pacs.004.001.14 | Payment Return |
| pacs.007.001.13 | FI to FI Payment Reversal |
| pacs.008.001.13 | FI to FI Customer Credit Transfer |
| pacs.009.001.12 | Financial Institution Credit Transfer |
| pacs.010.001.06 | Financial Institution Direct Debit |
| pacs.028.001.06 | FI to FI Payment Status Request |
| pacs.029.001.02 | Status Report on Transaction |

### Payments Initiation (pain) — 12 schemas
| Schema | Description |
|--------|-------------|
| pain.001.001.12 | Customer Credit Transfer Initiation |
| pain.002.001.14 | Customer Payment Status Report |
| pain.007.001.12 | Customer Payment Reversal |
| pain.008.001.11 | Customer Direct Debit Initiation |
| pain.009.001.08 | Mandate Initiation Request |
| pain.010.001.08 | Mandate Amendment Request |
| pain.011.001.08 | Mandate Cancellation Request |
| pain.012.001.08 | Mandate Acceptance Report |
| pain.013.001.11 | Creditor Payment Activation Request |
| pain.014.001.11 | Creditor Payment Activation Request Status Report |
| pain.017.001.04 | Mandate Copy Request |
| pain.018.001.04 | Mandate Suspension Request |

---

## UI Features

### Navigation
- **Header nav bar** with pill-style links between pages:
  - **⚡ Validator** → `/` (XML validation page)
  - **🔍 XSD Viewer** → `/viewer` (schema explorer page)
  - **📝 Editor** → `/editor` (side-by-side editor page)
- **Theme toggle** — pill-shaped button with 🌙/☀️ icons and animated sliding thumb to switch between dark and light modes.
- Active page is highlighted with indigo accent.
- Consistent header with logo, nav, theme toggle, and schema count badge across all pages.

### Schema Selector Panel (Left Sidebar — Both Pages)
- Lists all 39 schemas grouped by category (camt, pacs, pain).
- Color-coded icons per category (cyan, indigo, rose).
- Search/filter functionality by name, message ID, or description.
- Sticky positioning for easy access while scrolling.

### Validator Page (`/`)

#### XML Input
- **Editor tab**: Textarea with monospace font for pasting XML content.
- **Upload tab**: Drag-and-drop zone for uploading `.xml` files.
- **Auto-detect**: Automatically selects the correct schema when an XML file with a namespace is uploaded.
- **Load Sample**: Pre-loads a valid `pacs.008.001.13` sample message for quick testing.

#### Schema Details Card
- Displays message ID, version, category, and description of the selected schema.

#### Validation Results
- **Status banner**: Green (passed) or red (failed) with error/warning counts.
- **Statistics**: Total errors, warnings, types checked, and complex types validated.
- **Error list**: Each error shows:
  - Sequential number with color-coded badge (red for errors, yellow for warnings).
  - XPath-style element path.
  - Descriptive error message.
  - Error/warning type badge.

#### Stats Bar
- Shows total schema count and per-category breakdown.

### XSD Viewer Page (`/viewer`)

#### Schema Overview Card
- Target namespace (full URN).
- Root element and root type mapping.
- Count of complex types and simple types in the schema.

#### Tree View
- Interactive collapsible tree starting from the `Document` root element.
- Color-coded node icons:
  - ◆ Indigo — complex types
  - ○ Emerald — simple types
  - ◇ Amber — choice elements
- Each node displays:
  - Element name and type badge (complex/simple).
  - Cardinality `[minOccurs..maxOccurs]`.
  - Required/optional indicator.
- Choice groups shown with dashed amber border and "pick one" label.
- Inline type details on expand for simple types: base type, pattern, length constraints, enumerations.
- **Expand All** / **Collapse All** controls.
- Max recursion depth of 8 levels to prevent infinite loops.

#### Types List View
- Flat listing of all types in the selected schema.
- Filterable by type name.
- Complex type cards show child elements with types, cardinality, and required/optional.
- Simple type cards show restriction details (base, pattern, enumerations, length constraints).
- Scrollable list with max height.

### Editor Page (`/editor`)

#### Toolbar
- **Schema dropdown** with search/filter — compact inline selector replacing the sidebar.
- **Validate**, **Sample**, **Clear**, **Open File** action buttons.
- **Status pill** — shows ✓ Valid (green) or ✕ N errors (red) after validation.
- **Line/character counter** — live stats in the bottom-right of the toolbar.

#### Code Editor (Left Pane)
- Monospace textarea with configurable tab size.
- **Line number gutter** with error indicators:
  - Red dot marker on lines with validation errors.
  - Highlighted line numbers for error lines.
  - Click on an error line number to jump/highlight.
- **Inline line highlighting** — translucent red overlay on error lines, amber on warning lines.
- **Active line highlight** — indigo overlay when clicking an error in the results panel.
- Synced scrolling between line numbers, highlights, and textarea.
- File upload and drag-and-drop support.
- Auto-schema detection from XML namespace on file load.

#### Problems Panel (Right Pane)
- **Error/warning summary bar** with counts.
- **Error list** with click-to-jump navigation:
  - Each error shows type badge (E/W), line number, XPath, and message.
  - Clicking an error scrolls the editor to the corresponding line.
  - Active error is highlighted with indigo accent.
- **Success state** with validation stats (types checked, complex types validated).
- **Empty state** when no validation has been run yet.

#### Error-to-Line Mapping
- Validation errors are mapped to XML line numbers client-side by:
  - Searching for the element tag name in the XML lines.
  - For "missing" errors, highlighting the parent element line.
  - For choice errors, highlighting the choice container line.

---

## Design System

- **Themes**: Dark mode (default) and light mode, switchable via toggle in the nav header.
  - **Dark**: Deep slate backgrounds (`#0a0e1a`, `#111827`), light text (`#e2e8f0`), glassmorphism effects.
  - **Light**: Clean white/gray backgrounds (`#f8fafc`, `#f1f5f9`), dark text (`#1e293b`), subtle glassmorphism.
- **Theme persistence**: Stored in `localStorage('theme')`. An inline script in `layout.tsx` reads it before React hydrates to prevent flash of wrong theme.
- **CSS architecture**: 80+ color tokens defined as CSS custom properties in `:root` (dark) and `[data-theme="light"]` (light). All UI elements reference variables — no hardcoded colors.
- **Fonts**: Inter (UI), JetBrains Mono (code/schema names).
- **Colors**: Indigo primary, cyan/emerald/rose accents (adjusted for contrast in each theme).
- **Animations**: Fade-in, slide-up, pulse dot, spin loader, theme toggle slide.
- **Responsive**: Adapts to tablet and mobile viewports.

---

## Running the Application

```bash
cd app
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Security Considerations

- XSD files are read from the filesystem (not user-controlled paths).
- Schema file parameter is validated against existing files in `/public/xsd/`.
- No directory traversal — `path.join` with a fixed base directory.
- XML input is parsed server-side with `fast-xml-parser` (no `eval`).

---
