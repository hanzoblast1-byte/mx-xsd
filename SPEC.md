# XSD Schema Viewer — Program Specification

## Overview

A single-page web application for browsing and exploring ISO 20022 XML Schema Definition (XSD) files interactively. The app provides a two-panel interface with a navigable tree view on the left and a detail panel on the right.

**Tech Stack:** Vanilla HTML, CSS, JavaScript (no frameworks, no build step)  
**Fonts:** Inter (UI), JetBrains Mono (code/values) — loaded via Google Fonts  
**Theme:** Dark mode with glassmorphism, indigo/cyan accent palette

---

## File Structure

```
├── index.html          # Main HTML layout & structure
├── styles.css          # Design system, dark theme, all styling (400+ lines)
├── xsd-parser.js       # XSD schema parsing engine (270+ lines)
├── xsd-viewer.js       # UI rendering, interaction & navigation (380+ lines)
├── SPEC.md             # This specification
└── xsd/                # ISO 20022 XSD schema files (24 files)
    ├── camt.*.xsd      #   Cash Management (2 files)
    ├── pacs.*.xsd      #   Payments Clearing & Settlement (10 files)
    └── pain.*.xsd      #   Payments Initiation (12 files)
```

### Supported XSD Files (ISO 20022)

#### camt — Cash Management

| File | Message Type |
|------|-------------|
| camt.035.001.06.xsd | Proprietary Format Investigation |
| camt.036.001.06.xsd | Debit Authorisation Response |

#### pacs — Payments Clearing & Settlement

| File | Message Type |
|------|-------------|
| pacs.002.001.12.xsd | FI-to-FI Payment Status Report v12 |
| pacs.002.001.15.xsd | FI-to-FI Payment Status Report v15 |
| pacs.003.001.11.xsd | FI-to-FI Customer Direct Debit |
| pacs.004.001.14.xsd | Payment Return |
| pacs.007.001.13.xsd | FI-to-FI Payment Reversal |
| pacs.008.001.13.xsd | FI-to-FI Customer Credit Transfer |
| pacs.009.001.12.xsd | Financial Institution Credit Transfer |
| pacs.010.001.06.xsd | FI-to-FI Direct Debit |
| pacs.028.001.06.xsd | FI-to-FI Payment Status Request |
| pacs.029.001.02.xsd | Claim Non Receipt |

#### pain — Payments Initiation

| File | Message Type |
|------|-------------|
| pain.001.001.12.xsd | Customer Credit Transfer Initiation |
| pain.002.001.14.xsd | Customer Payment Status Report |
| pain.007.001.12.xsd | Customer Payment Reversal |
| pain.008.001.11.xsd | Customer Direct Debit Initiation |
| pain.009.001.08.xsd | Mandate Initiation Request |
| pain.010.001.08.xsd | Mandate Amendment Request |
| pain.011.001.08.xsd | Mandate Cancellation Request |
| pain.012.001.08.xsd | Mandate Acceptance Report |
| pain.013.001.11.xsd | Creditor Payment Activation Request |
| pain.014.001.11.xsd | Creditor Payment Activation Request Status Report |
| pain.017.001.04.xsd | Mandate Copy Request |
| pain.018.001.04.xsd | Mandate Suspension Request |

---

## Architecture

### Module Separation

```
┌──────────────────┐    ┌───────────────────┐
│   XSDParser      │───▶│   XSDViewer        │
│   (xsd-parser.js)│    │   (xsd-viewer.js)  │
│                  │    │                    │
│  - parse()       │    │  - _renderTree()   │
│  - buildTree()   │    │  - _renderDetail() │
│  - getTypeList() │    │  - _handleKeyboard │
└──────────────────┘    └───────────────────┘
```

- **XSDParser** is a pure data module — parses XSD XML and builds a data tree. No DOM rendering.
- **XSDViewer** is the UI controller — takes parser output and renders interactive DOM.
- Both are exposed as classes on `window` for simple script-tag usage.

---

## Data Model

### XSDParser Internal State

```
types: Map<string, TypeInfo>
groups: Map<string, GroupInfo>
rootElements: Array<{ name: string, type: string }>
```

### TypeInfo (simpleType)

```javascript
{
  name: string,
  category: 'simpleType',
  baseType: string,          // e.g. 'xs:string', 'xs:decimal'
  restrictions: {
    enumerations?: string[], // e.g. ['ADDR', 'PBOX', 'HOME']
    pattern?: string,        // regex pattern
    minLength?: string,
    maxLength?: string,
    minInclusive?: string,
    totalDigits?: string,
    fractionDigits?: string
  }
}
```

### TypeInfo (complexType)

```javascript
{
  name: string,
  category: 'complexType',
  compositorType: 'sequence' | 'choice' | 'all' | 'extension' | 'restriction' | null,
  baseType?: string,         // for extension/restriction
  children: Array<{
    name: string,
    type: string,
    minOccurs: string,       // default '1'
    maxOccurs: string        // default '1', can be 'unbounded'
  }>,
  attributes: Array<{
    name: string,
    type: string,
    use: string              // 'required' | 'optional'
  }>
}
```

### Tree Node (built by buildTree())

```javascript
{
  name: string,
  typeName: string,
  minOccurs: string,
  maxOccurs: string,
  path: string,             // XPath-like: 'Document/FIToFIPmtStsRpt/GrpHdr'
  children: TreeNode[],
  typeInfo: TypeInfo | null,
  nodeKind: 'element' | 'choice' | 'any',
  circular?: boolean         // true if type was already visited (prevents infinite recursion)
}
```

---

## Features

### 1. Schema Loading
- **Dropdown selector** — Pre-populated with all 24 XSD files, grouped by message family (camt, pacs, pain)
- **File upload button** — Opens native file picker for .xsd/.xml files
- **Drag and drop** — Drop XSD files onto the tree panel
- **Auto-load** — First file in dropdown loads automatically on page open

### 2. Tree View (Left Panel)
- **Hierarchical tree** — Shows the full element structure of the schema
- **Expand/collapse** — Click chevron or node row to toggle
- **Expand All / Collapse All** — Toolbar buttons
- **Visual icons** with letters indicating node type:
  - `R` (red) — Root element
  - `C` (blue) — Complex type element
  - `S` (green) — Simple type element
  - `?` (amber) — Choice group
  - `*` (green) — xs:any wildcard
  - `↻` (amber) — Circular reference (recursion stopped)
  - `E` (cyan) — Generic element
- **Badges** — Required/optional indicator + cardinality (e.g. `0..∞`)
- **Type annotation** — Shows `: TypeName` after element name in monospace

### 3. Detail Panel (Right Panel)
- **Clickable breadcrumb** — Navigate to any ancestor by clicking path segments
- **Properties card** — Element name, type, XPath, min/maxOccurs, required, base type, compositor
- **Restrictions card** — Pattern, min/maxLength, digits, enumerations (as chips)
- **Child elements table** — Name, type (clickable link), min, max, required
- **Attributes table** — Name, type, use
- **Entrance animation** — fadeIn on content switch

### 4. Search
- **Real-time filtering** — Filters on element name and type name
- **Auto-expand parents** — When a match is found, its ancestor nodes expand
- **Highlight** — Matching nodes get amber highlight background

### 5. Type Navigation
- **Clickable type links** in the child elements table navigate to the first matching tree node
- **Breadcrumb navigation** — Click any breadcrumb segment to navigate to that path in the tree
- Automatically expands parents and scrolls to the target node

### 6. Keyboard Navigation
- **↑ / ↓** — Move selection up/down through visible tree nodes
- **→** — Expand current node (if collapsed and has children)
- **←** — Collapse current node, or navigate to parent
- **Enter / Space** — Toggle expand/collapse
- Tree container is focusable via `tabindex="0"`

### 7. Accessibility
- ARIA attributes: `role="treeitem"`, `aria-expanded`, `aria-level`
- Children containers have `role="group"`
- Focus ring on tree container
- Keyboard hint shown in empty detail panel

---

## XSD Parsing Capabilities

### Supported XSD Constructs

| Construct | Support |
|-----------|---------|
| `xs:simpleType` with `xs:restriction` | ✅ Full |
| `xs:complexType` with `xs:sequence` | ✅ Full |
| `xs:complexType` with `xs:choice` | ✅ Full |
| `xs:complexType` with `xs:all` | ✅ Full |
| `xs:simpleContent` > `xs:extension` | ✅ Full |
| `xs:simpleContent` > `xs:restriction` | ✅ Full |
| `xs:complexContent` > `xs:extension` | ✅ Full |
| `xs:complexContent` > `xs:restriction` | ✅ Full |
| `xs:group` (named + ref) | ✅ Full |
| `xs:any` wildcard | ✅ Full |
| `xs:attribute` (direct + inside extension) | ✅ Full |
| Enumeration, pattern, length, digits | ✅ Full |
| Circular type references | ✅ Detected & stopped |

### Not Supported (out of scope for ISO 20022)

| Construct | Notes |
|-----------|-------|
| `xs:import` / `xs:include` | Multi-file schemas not resolved |
| `xs:attributeGroup` | Not used in ISO 20022 |
| `xs:union` / `xs:list` | Rare in ISO 20022 |
| `xs:key` / `xs:keyref` | Identity constraints |
| `xs:redefine` | Deprecated in XSD 1.1 |

---

## Design System (CSS)

### Color Tokens

```css
--bg-primary:       #0a0e1a     /* Page background */
--bg-secondary:     #111827     /* Card backgrounds */
--bg-card:          rgba(17, 24, 39, 0.7)
--bg-glass:         rgba(30, 41, 59, 0.5)
--border:           rgba(99, 102, 241, 0.15)
--border-hover:     rgba(99, 102, 241, 0.4)
--text-primary:     #e2e8f0     /* Main text */
--text-secondary:   #94a3b8     /* Secondary text */
--text-muted:       #64748b     /* Muted/labels */
--accent-blue:      #6366f1     /* Indigo — primary accent (complex types) */
--accent-cyan:      #06b6d4     /* Cyan — elements, gradient */
--accent-green:     #10b981     /* Green — simple types */
--accent-amber:     #f59e0b     /* Amber — choice, warnings */
--accent-red:       #ef4444     /* Red — root element */
```

### Typography
- **UI Font:** Inter (300–700 weights)
- **Code Font:** JetBrains Mono (400–500)
- Both loaded from Google Fonts CDN

### Layout
- Header: fixed top bar with glassmorphism gradient
- Main split: 42% tree panel / 58% detail panel
- Tree panel: toolbar (search + buttons) + scrollable tree
- Detail panel: scrollable content area

### Effects
- Glassmorphism: `backdrop-filter: blur()` + semi-transparent backgrounds
- Smooth transitions: `0.2s cubic-bezier(0.4, 0, 0.2, 1)`
- Selected row: inset left border accent
- Tree expand/collapse: `max-height` CSS transition
- Detail content: `fadeIn` keyframe animation
- Custom scrollbar styling (indigo-tinted)

---

## Running the Application

### Requirements
- A local HTTP server (required because `fetch()` is used to load XSD files)
- Any modern browser (Chrome, Firefox, Edge, Safari)

### Quick Start

```bash
cd c:\wsprj2\ag\2
npx -y http-server . -p 8080 -c-1
```

Then open: **http://127.0.0.1:8080/index.html**

### Alternative: Python

```bash
cd c:\wsprj2\ag\2
python -m http.server 8080
```

### Direct File (limited)
Opening `index.html` directly via `file://` protocol will **not** work for the dropdown file loading (CORS restriction). File upload and drag-and-drop will still work.

---

## Security Considerations

- All dynamic HTML content is sanitized via `_esc()` (creates a text node, reads innerHTML)
- XSD attribute values (names, types) are all escaped before HTML injection
- No external API calls — fully client-side application
- No cookies, no storage, no tracking

---

## Future Enhancement Ideas

- [ ] Multi-file schema support (`xs:import` / `xs:include` resolution)
- [ ] Export tree as JSON or CSV
- [ ] Schema comparison (diff two XSD versions)
- [ ] Full-text search across all loaded schemas
- [ ] Generate sample XML from schema
- [ ] Print/PDF export of schema documentation
- [ ] Dark/light theme toggle
- [ ] Schema validation (validate XML against loaded XSD)
