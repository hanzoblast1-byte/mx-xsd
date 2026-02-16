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
  schemaInfo: {
    targetNamespace: string;
    rootElement: string;
    rootType: string;
  } | null;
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

export default function ValidatorPage() {
  const [schemas, setSchemas] = useState<SchemaInfo[]>([]);
  const [grouped, setGrouped] = useState<Record<string, SchemaInfo[]>>({});
  const [selectedSchema, setSelectedSchema] = useState<string>('');
  const [xmlInput, setXmlInput] = useState('');
  const [activeTab, setActiveTab] = useState<'editor' | 'upload'>('editor');
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [schemaFilter, setSchemaFilter] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragover, setDragover] = useState(false);

  useEffect(() => {
    fetch('/api/schemas')
      .then(r => r.json())
      .then(data => {
        setSchemas(data.schemas);
        setGrouped(data.grouped);
      })
      .catch(console.error);
  }, []);

  const autoDetectSchema = useCallback((xml: string) => {
    const nsMatch = xml.match(/xmlns="urn:iso:std:iso:20022:tech:xsd:([^"]+)"/);
    if (nsMatch) {
      const schemaName = nsMatch[1];
      const match = schemas.find(s => s.name === schemaName);
      if (match) {
        setSelectedSchema(match.filename);
      }
    }
  }, [schemas]);

  const handleValidate = async () => {
    if (!xmlInput.trim() || !selectedSchema) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xml: xmlInput, schemaFile: selectedSchema }),
      });
      const data = await resp.json();
      setResult(data);
    } catch (err) {
      console.error('Validation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = () => {
    setXmlInput(SAMPLE_XML);
    setSelectedSchema('pacs.008.001.13.xsd');
    setResult(null);
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target!.result as string;
      setXmlInput(text);
      setActiveTab('editor');
      autoDetectSchema(text);
      setResult(null);
    };
    reader.readAsText(file);
  };

  const selectedSchemaInfo = schemas.find(s => s.filename === selectedSchema);

  const categoryColors: Record<string, string> = {
    camt: 'cyan',
    pacs: 'indigo',
    pain: 'rose',
  };

  const filteredGrouped = Object.entries(grouped).reduce((acc, [cat, items]) => {
    const filtered = items.filter((s: SchemaInfo) =>
      !schemaFilter ||
      s.name.toLowerCase().includes(schemaFilter.toLowerCase()) ||
      s.description.toLowerCase().includes(schemaFilter.toLowerCase()) ||
      s.messageId.toLowerCase().includes(schemaFilter.toLowerCase())
    );
    if (filtered.length) acc[cat] = filtered;
    return acc;
  }, {} as Record<string, SchemaInfo[]>);

  return (
    <div className="validator-layout">
      {/* LEFT SIDEBAR */}
      <aside className="v-sidebar">
        <div className="v-sidebar-header">
          <h2>Schemas</h2>
          <span className="v-schema-count">{schemas.length}</span>
        </div>
        <div className="v-sidebar-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="Filter schemas..."
            value={schemaFilter}
            onChange={e => setSchemaFilter(e.target.value)}
          />
        </div>
        <div className="v-sidebar-list">
          {Object.entries(filteredGrouped).map(([cat, items]) => (
            <div key={cat} className="v-schema-group">
              <div className={`v-group-label ${categoryColors[cat] || ''}`}>
                <span className={`v-cat-dot ${categoryColors[cat] || ''}`} />
                {cat}
                <span className="v-group-count">{items.length}</span>
              </div>
              {items.map((s: SchemaInfo) => (
                <button
                  key={s.filename}
                  className={`v-schema-item${selectedSchema === s.filename ? ' active' : ''}`}
                  onClick={() => { setSelectedSchema(s.filename); setResult(null); }}
                >
                  <span className="v-schema-name">{s.name}</span>
                  <span className="v-schema-desc">{s.description}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="v-main">
        {/* Schema details card */}
        {selectedSchemaInfo && (
          <div className="v-schema-card">
            <div className="v-schema-card-row">
              <span className={`v-cat-badge ${categoryColors[selectedSchemaInfo.category] || ''}`}>
                {selectedSchemaInfo.category}
              </span>
              <span className="v-schema-card-name">{selectedSchemaInfo.name}</span>
              <span className="v-schema-card-ver">v{selectedSchemaInfo.version}</span>
            </div>
            <div className="v-schema-card-desc">{selectedSchemaInfo.description}</div>
          </div>
        )}

        {/* XML Input area */}
        <div className="v-input-section">
          <div className="v-input-tabs">
            <button
              className={`v-tab${activeTab === 'editor' ? ' active' : ''}`}
              onClick={() => setActiveTab('editor')}
            >Editor</button>
            <button
              className={`v-tab${activeTab === 'upload' ? ' active' : ''}`}
              onClick={() => setActiveTab('upload')}
            >Upload</button>
            <div className="v-input-actions">
              <button className="btn btn-primary" onClick={handleLoadSample}>Load Sample</button>
              <button
                className="btn btn-primary"
                onClick={handleValidate}
                disabled={loading || !xmlInput.trim() || !selectedSchema}
              >
                {loading ? 'Validating...' : 'Validate'}
              </button>
            </div>
          </div>

          {activeTab === 'editor' ? (
            <textarea
              className="v-xml-editor"
              placeholder="Paste your ISO 20022 XML message here..."
              value={xmlInput}
              onChange={e => { setXmlInput(e.target.value); setResult(null); }}
              spellCheck={false}
            />
          ) : (
            <div
              className={`v-upload-zone${dragover ? ' dragover' : ''}`}
              onDragOver={e => { e.preventDefault(); setDragover(true); }}
              onDragLeave={() => setDragover(false)}
              onDrop={e => {
                e.preventDefault();
                setDragover(false);
                const file = e.dataTransfer.files[0];
                if (file) handleFileUpload(file);
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 16V4m0 0L8 8m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
              </svg>
              <p>Drop XML file here or click to browse</p>
              <span className="v-upload-hint">.xml files supported</span>
            </div>
          )}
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
        </div>

        {/* Validation Results */}
        {result && (
          <div className="v-results animate-in">
            <div className={`v-status-banner ${result.valid ? 'valid' : 'invalid'}`}>
              <span className="v-status-icon">{result.valid ? '\u2713' : '\u2717'}</span>
              <span className="v-status-text">
                {result.valid ? 'Validation Passed' : 'Validation Failed'}
              </span>
              <span className="v-status-counts">
                {result.stats.totalErrors > 0 && (
                  <span className="v-count-error">{result.stats.totalErrors} error{result.stats.totalErrors !== 1 ? 's' : ''}</span>
                )}
                {result.stats.totalWarnings > 0 && (
                  <span className="v-count-warning">{result.stats.totalWarnings} warning{result.stats.totalWarnings !== 1 ? 's' : ''}</span>
                )}
              </span>
            </div>

            <div className="v-stats-bar">
              <div className="v-stat">
                <span className="v-stat-num">{result.stats.elementsChecked}</span>
                <span className="v-stat-label">Elements Checked</span>
              </div>
              <div className="v-stat">
                <span className="v-stat-num">{result.stats.typesValidated}</span>
                <span className="v-stat-label">Types Validated</span>
              </div>
              <div className="v-stat">
                <span className="v-stat-num">{result.stats.totalErrors}</span>
                <span className="v-stat-label">Errors</span>
              </div>
              <div className="v-stat">
                <span className="v-stat-num">{result.stats.totalWarnings}</span>
                <span className="v-stat-label">Warnings</span>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="v-error-list">
                {result.errors.map((err, i) => (
                  <div key={i} className={`v-error-item ${err.type}`}>
                    <span className={`v-error-badge ${err.type}`}>
                      {i + 1}
                    </span>
                    <div className="v-error-content">
                      <div className="v-error-path">{err.path}</div>
                      <div className="v-error-msg">{err.message}</div>
                    </div>
                    <span className={`v-error-type-badge ${err.type}`}>
                      {err.type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stats bar */}
        {schemas.length > 0 && !result && (
          <div className="v-stats-bar bottom">
            <div className="v-stat">
              <span className="v-stat-num">{schemas.length}</span>
              <span className="v-stat-label">Total Schemas</span>
            </div>
            {Object.entries(grouped).map(([cat, items]) => (
              <div key={cat} className="v-stat">
                <span className="v-stat-num">{items.length}</span>
                <span className="v-stat-label">{cat}</span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
