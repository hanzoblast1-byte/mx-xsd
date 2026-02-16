'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

interface SchemaInfo {
  filename: string;
  name: string;
  category: string;
  messageId: string;
  version: string;
  description: string;
}

interface ValidationError {
  type: 'error' | 'warning';
  path: string;
  message: string;
  line?: number;
}

interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  stats: {
    totalErrors: number;
    totalWarnings: number;
    elementsChecked: number;
    typesValidated: number;
  };
}

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.13">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>MSG-001-20240115</MsgId>
      <CreDtTm>2024-01-15T10:30:00Z</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <SttlmInf>
        <SttlmMtd>INDA</SttlmMtd>
      </SttlmInf>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId>
        <InstrId>INSTR-001</InstrId>
        <EndToEndId>E2E-001</EndToEndId>
        <UETR>eb6305c9-1f7f-49de-aed0-16487c27b42d</UETR>
      </PmtId>
      <IntrBkSttlmAmt Ccy="USD">1000.00</IntrBkSttlmAmt>
      <ChrgBr>SLEV</ChrgBr>
      <Dbtr>
        <Nm>John Doe</Nm>
      </Dbtr>
      <DbtrAgt>
        <FinInstnId>
          <BICFI>BANKUS33XXX</BICFI>
        </FinInstnId>
      </DbtrAgt>
      <CdtrAgt>
        <FinInstnId>
          <BICFI>BANKGB2LXXX</BICFI>
        </FinInstnId>
      </CdtrAgt>
      <Cdtr>
        <Nm>Jane Smith</Nm>
      </Cdtr>
    </CdtTrfTxInf>
  </FIToFICstmrCdtTrf>
</Document>`;

export default function EditorPage() {
  const [schemas, setSchemas] = useState<SchemaInfo[]>([]);
  const [selectedSchema, setSelectedSchema] = useState('');
  const [xmlContent, setXmlContent] = useState('');
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeError, setActiveError] = useState<number | null>(null);
  const [schemaFilter, setSchemaFilter] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const highlightsRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/schemas')
      .then(r => r.json())
      .then(data => setSchemas(data.schemas))
      .catch(console.error);
  }, []);

  const autoDetectSchema = useCallback((xml: string) => {
    const nsMatch = xml.match(/xmlns="urn:iso:std:iso:20022:tech:xsd:([^"]+)"/);
    if (nsMatch) {
      const schemaName = nsMatch[1];
      const match = schemas.find(s => s.name === schemaName);
      if (match) setSelectedSchema(match.filename);
    }
  }, [schemas]);

  // Map errors to line numbers
  const mapErrorsToLines = useCallback((errors: ValidationError[], xml: string): ValidationError[] => {
    const lines = xml.split('\n');
    return errors.map(err => {
      const pathParts = err.path.split('/').filter(Boolean);
      const searchTag = pathParts[pathParts.length - 1];

      if (searchTag) {
        // For missing errors, search for parent
        const isMissing = err.message.includes('missing');
        const tagToFind = isMissing && pathParts.length > 1
          ? pathParts[pathParts.length - 2]
          : searchTag;

        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes(`<${tagToFind}`) || lines[i].includes(`<${tagToFind}>`)) {
            return { ...err, line: i + 1 };
          }
        }
      }
      return { ...err, line: 1 };
    });
  }, []);

  const handleValidate = async () => {
    if (!xmlContent.trim() || !selectedSchema) return;
    setLoading(true);
    setActiveError(null);
    try {
      const resp = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xml: xmlContent, schemaFile: selectedSchema }),
      });
      const data = await resp.json();
      data.errors = mapErrorsToLines(data.errors, xmlContent);
      setResult(data);
    } catch (err) {
      console.error('Validation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = () => {
    setXmlContent(SAMPLE_XML);
    setSelectedSchema('pacs.008.001.13.xsd');
    setResult(null);
    setActiveError(null);
  };

  const handleClear = () => {
    setXmlContent('');
    setResult(null);
    setActiveError(null);
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target!.result as string;
      setXmlContent(text);
      autoDetectSchema(text);
      setResult(null);
      setActiveError(null);
    };
    reader.readAsText(file);
  };

  const scrollToLine = (lineNum: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const lineHeight = 20;
    const scrollTop = (lineNum - 1) * lineHeight - ta.clientHeight / 2 + lineHeight;
    ta.scrollTop = Math.max(0, scrollTop);
    if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = ta.scrollTop;
    if (highlightsRef.current) highlightsRef.current.scrollTop = ta.scrollTop;
  };

  const handleErrorClick = (idx: number) => {
    setActiveError(idx);
    const err = result?.errors[idx];
    if (err?.line) scrollToLine(err.line);
  };

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = ta.scrollTop;
    if (highlightsRef.current) highlightsRef.current.scrollTop = ta.scrollTop;
  };

  const lines = xmlContent.split('\n');
  const lineCount = lines.length;

  const errorLines = new Set<number>();
  const warningLines = new Set<number>();
  const activeLineNum = activeError !== null ? result?.errors[activeError]?.line : null;

  if (result) {
    for (const err of result.errors) {
      if (err.line) {
        if (err.type === 'error') errorLines.add(err.line);
        else warningLines.add(err.line);
      }
    }
  }

  const filteredSchemas = schemas.filter(s =>
    !schemaFilter ||
    s.name.toLowerCase().includes(schemaFilter.toLowerCase()) ||
    s.description.toLowerCase().includes(schemaFilter.toLowerCase())
  );

  const charCount = xmlContent.length;

  return (
    <div className="editor-layout">
      {/* TOOLBAR */}
      <div className="e-toolbar">
        <div className="e-toolbar-left">
          <div className="e-schema-select">
            <input
              type="text"
              className="e-schema-filter"
              placeholder="Search schema..."
              value={schemaFilter}
              onChange={e => setSchemaFilter(e.target.value)}
            />
            <select
              className="file-select"
              value={selectedSchema}
              onChange={e => { setSelectedSchema(e.target.value); setResult(null); }}
            >
              <option value="">Select schema...</option>
              {filteredSchemas.map(s => (
                <option key={s.filename} value={s.filename}>
                  {s.name} — {s.description}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="e-toolbar-right">
          <button className="btn btn-primary" onClick={handleValidate} disabled={loading || !xmlContent.trim() || !selectedSchema}>
            {loading ? 'Validating...' : 'Validate'}
          </button>
          <button className="btn" onClick={handleLoadSample}>Sample</button>
          <button className="btn" onClick={handleClear}>Clear</button>
          <button className="btn" onClick={() => fileInputRef.current?.click()}>Open File</button>
          <input
            ref={fileInputRef}
            type="file"
            className="file-input-hidden"
            accept=".xml"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />
          {result && (
            <span className={`e-status-pill ${result.valid ? 'valid' : 'invalid'}`}>
              {result.valid ? '\u2713 Valid' : `\u2717 ${result.stats.totalErrors} error${result.stats.totalErrors !== 1 ? 's' : ''}`}
            </span>
          )}
          <span className="e-line-counter">
            {lineCount} lines, {charCount} chars
          </span>
        </div>
      </div>

      <div className="e-content">
        {/* LEFT: CODE EDITOR */}
        <div className="e-editor-pane">
          <div className="e-editor-wrapper">
            <div className="e-line-numbers" ref={lineNumbersRef}>
              {Array.from({ length: lineCount }, (_, i) => {
                const ln = i + 1;
                const isError = errorLines.has(ln);
                const isWarning = warningLines.has(ln);
                return (
                  <div
                    key={ln}
                    className={`e-line-num${isError ? ' error' : isWarning ? ' warning' : ''}${activeLineNum === ln ? ' active' : ''}`}
                    onClick={() => {
                      if (isError || isWarning) {
                        const idx = result?.errors.findIndex(e => e.line === ln);
                        if (idx !== undefined && idx >= 0) handleErrorClick(idx);
                      }
                    }}
                  >
                    {isError && <span className="e-error-dot" />}
                    {ln}
                  </div>
                );
              })}
            </div>
            <div className="e-highlights" ref={highlightsRef}>
              {Array.from({ length: lineCount }, (_, i) => {
                const ln = i + 1;
                const isError = errorLines.has(ln);
                const isWarning = !isError && warningLines.has(ln);
                const isActive = activeLineNum === ln;
                return (
                  <div
                    key={ln}
                    className={`e-highlight-line${isError ? ' error' : ''}${isWarning ? ' warning' : ''}${isActive ? ' active' : ''}`}
                  />
                );
              })}
            </div>
            <textarea
              ref={textareaRef}
              className="e-textarea"
              value={xmlContent}
              onChange={e => { setXmlContent(e.target.value); setResult(null); setActiveError(null); }}
              onScroll={handleScroll}
              placeholder="Paste or type XML here..."
              spellCheck={false}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) handleFileUpload(file);
              }}
            />
          </div>
        </div>

        {/* RIGHT: PROBLEMS PANEL */}
        <div className="e-problems-pane">
          <div className="e-problems-header">
            <h3>Problems</h3>
            {result && (
              <div className="e-problems-counts">
                {result.stats.totalErrors > 0 && (
                  <span className="e-prob-count error">{result.stats.totalErrors} errors</span>
                )}
                {result.stats.totalWarnings > 0 && (
                  <span className="e-prob-count warning">{result.stats.totalWarnings} warnings</span>
                )}
              </div>
            )}
          </div>

          <div className="e-problems-list">
            {!result && (
              <div className="e-problems-empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p>No validation results yet</p>
                <span>Select a schema and click Validate</span>
              </div>
            )}

            {result && result.valid && (
              <div className="e-problems-success">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p>Validation Passed</p>
                <div className="e-success-stats">
                  <span>{result.stats.elementsChecked} elements checked</span>
                  <span>{result.stats.typesValidated} types validated</span>
                </div>
              </div>
            )}

            {result && result.errors.map((err, i) => (
              <button
                key={i}
                className={`e-problem-item${activeError === i ? ' active' : ''}`}
                onClick={() => handleErrorClick(i)}
              >
                <span className={`e-problem-badge ${err.type}`}>
                  {err.type === 'error' ? 'E' : 'W'}
                </span>
                <div className="e-problem-content">
                  {err.line && <span className="e-problem-line">Ln {err.line}</span>}
                  <span className="e-problem-path">{err.path}</span>
                  <span className="e-problem-msg">{err.message}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
