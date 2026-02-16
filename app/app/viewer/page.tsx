'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { XSDParser, TreeNode, TypeInfo, ComplexTypeInfo } from '../lib/xsd-parser';
import { xsdFileGroups, defaultFile } from '../lib/xsd-files';

interface FlatNode {
  node: TreeNode;
  depth: number;
  expanded: boolean;
  visible: boolean;
  highlighted: boolean;
}

export default function ViewerPage() {
  const [parser] = useState(() => new XSDParser());
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [flatNodes, setFlatNodes] = useState<FlatNode[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileStats, setFileStats] = useState({ complex: 0, simple: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [dragover, setDragover] = useState(false);

  const treeContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const selectedNode = useMemo(() => {
    if (!selectedPath) return null;
    return flatNodes.find(fn => fn.node.path === selectedPath)?.node ?? null;
  }, [selectedPath, flatNodes]);

  // Flatten tree into a list for keyboard nav and rendering
  const flattenTree = useCallback((roots: TreeNode[]): FlatNode[] => {
    const result: FlatNode[] = [];
    const walk = (node: TreeNode, depth: number) => {
      result.push({ node, depth, expanded: false, visible: true, highlighted: false });
      if (node.children) {
        for (const child of node.children) {
          walk(child, depth + 1);
        }
      }
    };
    for (const root of roots) walk(root, 0);
    return result;
  }, []);

  // Process XSD text
  const processXSD = useCallback((text: string, name: string) => {
    parser.parse(text);
    const builtTree = parser.buildTree();
    const typeList = parser.getTypeList();
    const complexCount = typeList.filter(t => t.category === 'complexType').length;
    const simpleCount = typeList.filter(t => t.category === 'simpleType').length;

    setTree(builtTree);
    setFlatNodes(flattenTree(builtTree));
    setFileName(name);
    setFileStats({ complex: complexCount, simple: simpleCount });
    setSelectedPath(null);
    setSelectedIndex(-1);
    setSearchQuery('');
  }, [parser, flattenTree]);

  // Load from URL
  const loadFromUrl = useCallback(async (url: string) => {
    try {
      const resp = await fetch(url);
      const text = await resp.text();
      const name = url.split('/').pop() || '';
      processXSD(text, name);
    } catch (err) {
      console.error('Error loading XSD:', err);
    }
  }, [processXSD]);

  // Auto-load default file
  useEffect(() => {
    loadFromUrl(defaultFile);
  }, [loadFromUrl]);

  // Load from file upload
  const loadFromFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      processXSD(e.target!.result as string, file.name);
    };
    reader.readAsText(file);
  }, [processXSD]);

  // Toggle expand/collapse
  const toggleNode = useCallback((path: string) => {
    setFlatNodes(prev => prev.map(fn =>
      fn.node.path === path ? { ...fn, expanded: !fn.expanded } : fn
    ));
  }, []);

  // Expand parents of a path
  const expandParents = useCallback((path: string) => {
    const parts = path.split('/');
    const parentPaths = new Set<string>();
    let p = '';
    for (let i = 0; i < parts.length - 1; i++) {
      p = p ? p + '/' + parts[i] : parts[i];
      parentPaths.add(p);
    }
    setFlatNodes(prev => prev.map(fn =>
      parentPaths.has(fn.node.path) ? { ...fn, expanded: true } : fn
    ));
  }, []);

  // Select a node
  const selectNode = useCallback((path: string) => {
    setSelectedPath(path);
    expandParents(path);
  }, [expandParents]);

  // Navigate to type
  const navigateToType = useCallback((typeName: string) => {
    const match = flatNodes.find(fn => fn.node.typeName === typeName || fn.node.name === typeName);
    if (match) {
      expandParents(match.node.path);
      setSelectedPath(match.node.path);
      setTimeout(() => {
        const el = rowRefs.current.get(match.node.path);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
    }
  }, [flatNodes, expandParents]);

  // Navigate to path
  const navigateToPath = useCallback((path: string) => {
    expandParents(path);
    setSelectedPath(path);
    setTimeout(() => {
      const el = rowRefs.current.get(path);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }, [expandParents]);

  // Compute visible nodes based on expand state
  const visibleNodes = useMemo(() => {
    const result: FlatNode[] = [];
    const expandedPaths = new Set(flatNodes.filter(fn => fn.expanded).map(fn => fn.node.path));
    const query = searchQuery.toLowerCase().trim();

    for (const fn of flatNodes) {
      // Check if all ancestors are expanded
      const parts = fn.node.path.split('/');
      let ancestorsExpanded = true;
      let p = '';
      for (let i = 0; i < parts.length - 1; i++) {
        p = p ? p + '/' + parts[i] : parts[i];
        if (!expandedPaths.has(p)) {
          ancestorsExpanded = false;
          break;
        }
      }

      if (!ancestorsExpanded) continue;

      // Search filter
      if (query) {
        const nameMatch = fn.node.name.toLowerCase().includes(query);
        const typeMatch = fn.node.typeName?.toLowerCase().includes(query);
        if (!nameMatch && !typeMatch) continue;
      }

      result.push({ ...fn, highlighted: !!query });
    }
    return result;
  }, [flatNodes, searchQuery]);

  // Expand parents when search matches
  useEffect(() => {
    if (!searchQuery.trim()) return;
    const query = searchQuery.toLowerCase().trim();
    const matchedPaths = flatNodes
      .filter(fn => fn.node.name.toLowerCase().includes(query) || fn.node.typeName?.toLowerCase().includes(query))
      .map(fn => fn.node.path);

    const parentPaths = new Set<string>();
    for (const path of matchedPaths) {
      const parts = path.split('/');
      let p = '';
      for (let i = 0; i < parts.length - 1; i++) {
        p = p ? p + '/' + parts[i] : parts[i];
        parentPaths.add(p);
      }
    }

    if (parentPaths.size > 0) {
      setFlatNodes(prev => prev.map(fn =>
        parentPaths.has(fn.node.path) ? { ...fn, expanded: true } : fn
      ));
    }
  }, [searchQuery, flatNodes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Expand all / collapse all
  const setAllExpanded = useCallback((expanded: boolean) => {
    setFlatNodes(prev => prev.map(fn =>
      fn.node.children && fn.node.children.length > 0
        ? { ...fn, expanded }
        : fn
    ));
  }, []);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!visibleNodes.length) return;

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        const nextIdx = selectedIndex < visibleNodes.length - 1 ? selectedIndex + 1 : 0;
        setSelectedIndex(nextIdx);
        setSelectedPath(visibleNodes[nextIdx].node.path);
        setTimeout(() => {
          const el = rowRefs.current.get(visibleNodes[nextIdx].node.path);
          el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 0);
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        const prevIdx = selectedIndex > 0 ? selectedIndex - 1 : visibleNodes.length - 1;
        setSelectedIndex(prevIdx);
        setSelectedPath(visibleNodes[prevIdx].node.path);
        setTimeout(() => {
          const el = rowRefs.current.get(visibleNodes[prevIdx].node.path);
          el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 0);
        break;
      }
      case 'ArrowRight': {
        e.preventDefault();
        const current = visibleNodes[selectedIndex];
        if (current?.node.children?.length && !current.expanded) {
          toggleNode(current.node.path);
        }
        break;
      }
      case 'ArrowLeft': {
        e.preventDefault();
        const current = visibleNodes[selectedIndex];
        if (current?.expanded) {
          toggleNode(current.node.path);
        } else if (current) {
          const parentPath = current.node.path.split('/').slice(0, -1).join('/');
          const parentIdx = visibleNodes.findIndex(n => n.node.path === parentPath);
          if (parentIdx >= 0) {
            setSelectedIndex(parentIdx);
            setSelectedPath(visibleNodes[parentIdx].node.path);
            setTimeout(() => {
              const el = rowRefs.current.get(visibleNodes[parentIdx].node.path);
              el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 0);
          }
        }
        break;
      }
      case 'Enter':
      case ' ': {
        e.preventDefault();
        const current = visibleNodes[selectedIndex];
        if (current?.node.children?.length) {
          toggleNode(current.node.path);
        }
        break;
      }
    }
  }, [visibleNodes, selectedIndex, toggleNode]);

  // Render tree node recursively
  const renderTreeNode = useCallback((fn: FlatNode, idx: number) => {
    const { node, depth, expanded, highlighted } = fn;
    const hasChildren = node.children && node.children.length > 0;
    const isSelected = node.path === selectedPath;

    let iconClass = 'element', iconLetter = 'E';
    if (node.nodeKind === 'choice') { iconClass = 'choice'; iconLetter = '?'; }
    else if (node.nodeKind === 'any') { iconClass = 'simple'; iconLetter = '*'; }
    else if (node.circular) { iconClass = 'circular'; iconLetter = '\u21BB'; }
    else if (node.path === node.name) { iconClass = 'root'; iconLetter = 'R'; }
    else if (node.typeInfo) {
      if (node.typeInfo.category === 'complexType') { iconClass = 'complex'; iconLetter = 'C'; }
      else { iconClass = 'simple'; iconLetter = 'S'; }
    }

    const isRequired = node.minOccurs !== '0';

    return (
      <div key={node.path + '-' + idx} className="tree-node" data-path={node.path}>
        <div
          ref={el => { if (el) rowRefs.current.set(node.path, el); }}
          className={`tree-node-row${isSelected ? ' selected' : ''}${highlighted ? ' highlight' : ''}`}
          style={{ paddingLeft: `${8 + depth * 20}px` }}
          role="treeitem"
          aria-level={depth + 1}
          aria-expanded={hasChildren ? expanded : undefined}
          onClick={() => {
            const visIdx = visibleNodes.findIndex(v => v.node.path === node.path);
            setSelectedIndex(visIdx);
            setSelectedPath(node.path);
            if (hasChildren) toggleNode(node.path);
          }}
        >
          <span
            className={`tree-chevron${expanded ? ' expanded' : ''}${!hasChildren ? ' hidden' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (hasChildren) toggleNode(node.path);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </span>

          <span className={`tree-icon ${iconClass}`}>{iconLetter}</span>
          <span className="tree-label">{node.name}</span>
          <span className="tree-type">
            {node.typeName ? `: ${node.typeName}` : ''}
            {node.circular && <span className="badge-circular">{'\u21BB'} ref</span>}
          </span>

          <span className="tree-badges">
            {node.nodeKind !== 'choice' && (
              <>
                <span className={`badge-req ${isRequired ? 'required' : 'optional'}`}>
                  {isRequired ? 'req' : 'opt'}
                </span>
                {(node.maxOccurs === 'unbounded' || parseInt(node.maxOccurs) > 1) && (
                  <span className="badge-card">
                    {node.minOccurs}..{node.maxOccurs === 'unbounded' ? '\u221E' : node.maxOccurs}
                  </span>
                )}
              </>
            )}
          </span>
        </div>
      </div>
    );
  }, [selectedPath, visibleNodes, toggleNode]);

  // Detail panel content
  const renderDetail = () => {
    if (!selectedNode) {
      return (
        <div className="detail-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 12h6m-3-3v6m-7 4h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <p>Select an element from the tree to view details</p>
          <span className="detail-hint">Use &uarr;&darr; arrow keys to navigate, &larr;&rarr; to expand/collapse</span>
        </div>
      );
    }

    const node = selectedNode;
    const typeInfo = node.typeInfo;
    const pathParts = node.path.split('/');

    return (
      <div className="animate-in" key={node.path}>
        {/* Header with breadcrumb */}
        <div className="detail-header">
          <div className="detail-breadcrumb">
            {pathParts.map((part, idx) => {
              const partPath = pathParts.slice(0, idx + 1).join('/');
              return (
                <span key={partPath}>
                  {idx > 0 && <span className="breadcrumb-sep">/</span>}
                  <button className="breadcrumb-link" onClick={() => navigateToPath(partPath)}>
                    {part}
                  </button>
                </span>
              );
            })}
          </div>
          <div className="detail-title">
            {node.name}
            {typeInfo && (
              <span className={`detail-tag ${typeInfo.category === 'complexType' ? 'complex' : 'simple'}`}>
                {typeInfo.category}
              </span>
            )}
            {node.circular && <span className="detail-tag circular">circular ref</span>}
          </div>
        </div>

        {/* Properties */}
        <div className="detail-section">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M13 16h-1v-4h-1m1-4h.01" /><circle cx="12" cy="12" r="10" />
            </svg>
            Properties
          </h3>
          <div className="detail-card">
            <div className="detail-row">
              <span className="detail-label">Element Name</span>
              <span className="detail-value">{node.name}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Type</span>
              <span className="detail-value">{node.typeName || '\u2014'}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">XPath</span>
              <span className="detail-value detail-xpath">{node.path}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Min Occurs</span>
              <span className="detail-value">{node.minOccurs}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Max Occurs</span>
              <span className="detail-value">
                {node.maxOccurs === 'unbounded' ? '\u221E (unbounded)' : node.maxOccurs}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Required</span>
              <span className="detail-value">{node.minOccurs !== '0' ? '\u2713 Yes' : '\u2717 No'}</span>
            </div>
            {typeInfo && 'baseType' in typeInfo && typeInfo.baseType && (
              <div className="detail-row">
                <span className="detail-label">Base Type</span>
                <span className="detail-value">{typeInfo.baseType}</span>
              </div>
            )}
            {typeInfo && 'compositorType' in typeInfo && typeInfo.compositorType && (
              <div className="detail-row">
                <span className="detail-label">Compositor</span>
                <span className="detail-value">{typeInfo.compositorType}</span>
              </div>
            )}
          </div>
        </div>

        {/* Restrictions */}
        {typeInfo && 'restrictions' in typeInfo && typeInfo.restrictions && Object.keys(typeInfo.restrictions).length > 0 && (
          <div className="detail-section">
            <h3>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Restrictions
            </h3>
            <div className="detail-card">
              {typeInfo.restrictions.pattern && (
                <div className="detail-row">
                  <span className="detail-label">Pattern</span>
                  <span className="detail-value">{typeInfo.restrictions.pattern}</span>
                </div>
              )}
              {typeInfo.restrictions.minLength && (
                <div className="detail-row">
                  <span className="detail-label">Min Length</span>
                  <span className="detail-value">{typeInfo.restrictions.minLength}</span>
                </div>
              )}
              {typeInfo.restrictions.maxLength && (
                <div className="detail-row">
                  <span className="detail-label">Max Length</span>
                  <span className="detail-value">{typeInfo.restrictions.maxLength}</span>
                </div>
              )}
              {typeInfo.restrictions.minInclusive && (
                <div className="detail-row">
                  <span className="detail-label">Min Inclusive</span>
                  <span className="detail-value">{typeInfo.restrictions.minInclusive}</span>
                </div>
              )}
              {typeInfo.restrictions.totalDigits && (
                <div className="detail-row">
                  <span className="detail-label">Total Digits</span>
                  <span className="detail-value">{typeInfo.restrictions.totalDigits}</span>
                </div>
              )}
              {typeInfo.restrictions.fractionDigits && (
                <div className="detail-row">
                  <span className="detail-label">Fraction Digits</span>
                  <span className="detail-value">{typeInfo.restrictions.fractionDigits}</span>
                </div>
              )}
              {typeInfo.restrictions.enumerations && typeInfo.restrictions.enumerations.length > 0 && (
                <div className="detail-row column">
                  <span className="detail-label">Enumerations ({typeInfo.restrictions.enumerations.length})</span>
                  <div className="enum-list">
                    {typeInfo.restrictions.enumerations.map(v => (
                      <span key={v} className="enum-chip">{v}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Child Elements */}
        {typeInfo && typeInfo.category === 'complexType' && (typeInfo as ComplexTypeInfo).children?.length > 0 && (
          <div className="detail-section">
            <h3>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              Child Elements ({(typeInfo as ComplexTypeInfo).children.length})
            </h3>
            <div className="detail-card no-padding">
              <table className="detail-table">
                <thead>
                  <tr>
                    <th>Name</th><th>Type</th><th>Min</th><th>Max</th><th>Required</th>
                  </tr>
                </thead>
                <tbody>
                  {(typeInfo as ComplexTypeInfo).children.map((child, i) => {
                    const isReq = child.minOccurs !== '0';
                    const typeClickable = parser.types.has(child.type);
                    return (
                      <tr key={`${child.name}-${i}`}>
                        <td className="mono">{child.name}</td>
                        <td>
                          {typeClickable ? (
                            <button className="type-link mono" onClick={() => navigateToType(child.type)}>
                              {child.type}
                            </button>
                          ) : (
                            <span className="mono">{child.type || 'xs:any'}</span>
                          )}
                        </td>
                        <td className="mono">{child.minOccurs}</td>
                        <td className="mono">{child.maxOccurs === 'unbounded' ? '\u221E' : child.maxOccurs}</td>
                        <td>
                          <span className={`badge-req ${isReq ? 'required' : 'optional'}`}>
                            {isReq ? 'required' : 'optional'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Attributes */}
        {typeInfo && typeInfo.category === 'complexType' && (typeInfo as ComplexTypeInfo).attributes?.length > 0 && (
          <div className="detail-section">
            <h3>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
              </svg>
              Attributes ({(typeInfo as ComplexTypeInfo).attributes.length})
            </h3>
            <div className="detail-card no-padding">
              <table className="detail-table">
                <thead>
                  <tr><th>Name</th><th>Type</th><th>Use</th></tr>
                </thead>
                <tbody>
                  {(typeInfo as ComplexTypeInfo).attributes.map((attr, i) => (
                    <tr key={`${attr.name}-${i}`}>
                      <td className="mono">{attr.name}</td>
                      <td className="mono">{attr.type}</td>
                      <td>{attr.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* HEADER */}
      <header className="header">
        <div className="header-logo">
          <svg viewBox="0 0 28 28" fill="none">
            <rect x="2" y="2" width="24" height="24" rx="6" stroke="url(#hg)" strokeWidth="2" />
            <path d="M8 14l4 4 8-8" stroke="url(#hg)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <defs>
              <linearGradient id="hg" x1="0" y1="0" x2="28" y2="28">
                <stop stopColor="#6366f1" />
                <stop offset="1" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
          </svg>
          <h1>XSD Schema Viewer</h1>
        </div>

        <div className="file-info">
          {fileName ? (
            <>
              <span>{fileName}</span>
              <span className="badge">{fileStats.complex} complex</span>
              <span className="badge">{fileStats.simple} simple</span>
            </>
          ) : (
            <span>No file loaded</span>
          )}
        </div>

        <div className="header-controls">
          <select
            className="file-select"
            value={fileName ? xsdFileGroups.flatMap(g => g.files).find(f => f.label === fileName)?.value || '' : defaultFile}
            onChange={(e) => {
              if (e.target.value) loadFromUrl(e.target.value);
            }}
          >
            <option value="">&mdash; Select XSD file &mdash;</option>
            {xsdFileGroups.map(group => (
              <optgroup key={group.label} label={group.label}>
                {group.files.map(f => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </optgroup>
            ))}
          </select>

          <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 16V4m0 0L8 8m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
            </svg>
            Upload XSD
          </button>
          <input
            ref={fileInputRef}
            type="file"
            className="file-input-hidden"
            accept=".xsd,.xml"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadFromFile(file);
            }}
          />
        </div>
      </header>

      {/* MAIN CONTENT */}
      <div className="main">
        {/* LEFT: TREE PANEL */}
        <div className="tree-panel">
          <div className="panel-toolbar">
            <div className="search-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="text"
                placeholder="Search types and elements..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button className="btn-icon" title="Expand All" onClick={() => setAllExpanded(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 8l4-4 4 4M4 16l4 4 4-4M16 8l-4-4M16 16l-4 4" />
              </svg>
            </button>
            <button className="btn-icon" title="Collapse All" onClick={() => setAllExpanded(false)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 12h16" />
              </svg>
            </button>
          </div>

          <div
            ref={treeContainerRef}
            className={`tree-container${dragover ? ' dragover' : ''}`}
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragover(true); }}
            onDragLeave={() => setDragover(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragover(false);
              const file = e.dataTransfer.files[0];
              if (file && file.name.endsWith('.xsd')) loadFromFile(file);
            }}
          >
            {tree.length === 0 ? (
              <div className="drop-zone">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 16V4m0 0L8 8m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
                </svg>
                <p>Loading schema...</p>
              </div>
            ) : (
              visibleNodes.map((fn, idx) => renderTreeNode(fn, idx))
            )}
          </div>
        </div>

        {/* RIGHT: DETAIL PANEL */}
        <div className="detail-panel">
          {renderDetail()}
        </div>
      </div>
    </>
  );
}
