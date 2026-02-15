// === XSD Viewer Application ===

class XSDViewer {
    constructor() {
        this.parser = new XSDParser();
        this.tree = [];
        this.selectedNode = null;
        this.selectedIndex = -1;
        this.fileName = '';
        this.allNodes = [];

        this.treeContainer = document.getElementById('treeContainer');
        this.detailPanel = document.getElementById('detailPanel');
        this.searchInput = document.getElementById('searchInput');
        this.fileSelect = document.getElementById('fileSelect');
        this.fileInput = document.getElementById('fileInput');
        this.fileInfo = document.getElementById('fileInfo');

        this._bindEvents();
    }

    _bindEvents() {
        // File selector dropdown
        this.fileSelect.addEventListener('change', () => {
            const file = this.fileSelect.value;
            if (file) this._loadFromUrl(file);
        });

        // Upload button
        document.getElementById('btnUpload').addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this._loadFromFile(file);
        });

        // Search
        this.searchInput.addEventListener('input', () => this._filterTree());

        // Expand/Collapse
        document.getElementById('btnExpandAll').addEventListener('click', () => this._setAllExpanded(true));
        document.getElementById('btnCollapseAll').addEventListener('click', () => this._setAllExpanded(false));

        // Keyboard navigation
        this.treeContainer.addEventListener('keydown', (e) => this._handleKeyboard(e));

        // Drag and drop
        this.treeContainer.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); this.treeContainer.classList.add('dragover'); });
        this.treeContainer.addEventListener('dragleave', () => this.treeContainer.classList.remove('dragover'));
        this.treeContainer.addEventListener('drop', (e) => {
            e.preventDefault(); e.stopPropagation();
            this.treeContainer.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.name.endsWith('.xsd')) this._loadFromFile(file);
        });

        // Auto-load first file
        if (this.fileSelect.value) this._loadFromUrl(this.fileSelect.value);
    }

    _handleKeyboard(e) {
        const visibleNodes = this.allNodes.filter(n => n.el.style.display !== 'none');
        if (!visibleNodes.length) return;

        switch (e.key) {
            case 'ArrowDown': {
                e.preventDefault();
                const nextIdx = this.selectedIndex < visibleNodes.length - 1 ? this.selectedIndex + 1 : 0;
                const next = visibleNodes[nextIdx];
                if (next) {
                    this.selectedIndex = nextIdx;
                    this._selectNode(next);
                    next.row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                break;
            }
            case 'ArrowUp': {
                e.preventDefault();
                const prevIdx = this.selectedIndex > 0 ? this.selectedIndex - 1 : visibleNodes.length - 1;
                const prev = visibleNodes[prevIdx];
                if (prev) {
                    this.selectedIndex = prevIdx;
                    this._selectNode(prev);
                    prev.row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                break;
            }
            case 'ArrowRight': {
                e.preventDefault();
                const current = visibleNodes[this.selectedIndex];
                if (current && current.node.children && current.node.children.length > 0 && !current.expanded) {
                    this._toggleNode(current);
                }
                break;
            }
            case 'ArrowLeft': {
                e.preventDefault();
                const current = visibleNodes[this.selectedIndex];
                if (current && current.expanded) {
                    this._toggleNode(current);
                } else if (current) {
                    // Navigate to parent
                    const parentPath = current.node.path.split('/').slice(0, -1).join('/');
                    const parent = visibleNodes.find(n => n.node.path === parentPath);
                    if (parent) {
                        this.selectedIndex = visibleNodes.indexOf(parent);
                        this._selectNode(parent);
                        parent.row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                }
                break;
            }
            case 'Enter':
            case ' ': {
                e.preventDefault();
                const current = visibleNodes[this.selectedIndex];
                if (current && current.node.children && current.node.children.length > 0) {
                    this._toggleNode(current);
                }
                break;
            }
        }
    }

    async _loadFromUrl(url) {
        try {
            const resp = await fetch(url);
            const text = await resp.text();
            this.fileName = url.split('/').pop();
            this._processXSD(text);
        } catch (err) {
            console.error('Error loading XSD:', err);
        }
    }

    _loadFromFile(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            this.fileName = file.name;
            this._processXSD(e.target.result);
        };
        reader.readAsText(file);
    }

    _processXSD(text) {
        const result = this.parser.parse(text);
        this.tree = this.parser.buildTree();
        this.allNodes = [];
        this.selectedIndex = -1;

        // Update file info
        const typeList = this.parser.getTypeList();
        const complexCount = typeList.filter(t => t.category === 'complexType').length;
        const simpleCount = typeList.filter(t => t.category === 'simpleType').length;
        this.fileInfo.innerHTML = `
      <span>${this._esc(this.fileName)}</span>
      <span class="badge">${complexCount} complex</span>
      <span class="badge">${simpleCount} simple</span>
    `;

        this._renderTree();
        this.selectedNode = null;
        this._renderDetailEmpty();
    }

    _renderTree() {
        this.treeContainer.innerHTML = '';
        this.allNodes = [];
        if (!this.tree.length) {
            this.treeContainer.innerHTML = `
        <div class="drop-zone" id="dropZone">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 16V4m0 0L8 8m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4"/></svg>
          <p>Drop an XSD file here or use the controls above</p>
        </div>`;
            return;
        }

        // Use a document fragment for batch DOM insertion (performance)
        const fragment = document.createDocumentFragment();
        for (const root of this.tree) {
            fragment.appendChild(this._createTreeNode(root, 0));
        }
        this.treeContainer.appendChild(fragment);
    }

    _createTreeNode(node, depth) {
        const div = document.createElement('div');
        div.className = 'tree-node';
        div.dataset.path = node.path;

        const row = document.createElement('div');
        row.className = 'tree-node-row';
        row.style.paddingLeft = `${8 + depth * 4}px`;
        row.setAttribute('role', 'treeitem');
        row.setAttribute('aria-level', depth + 1);

        const hasChildren = node.children && node.children.length > 0;
        if (hasChildren) row.setAttribute('aria-expanded', 'false');

        // Chevron
        const chevron = document.createElement('span');
        chevron.className = `tree-chevron ${hasChildren ? '' : 'hidden'}`;
        chevron.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 5l7 7-7 7"/></svg>`;

        // Icon
        const icon = document.createElement('span');
        let iconClass = 'element', iconLetter = 'E';
        if (node.nodeKind === 'choice') { iconClass = 'choice'; iconLetter = '?'; }
        else if (node.nodeKind === 'any') { iconClass = 'simple'; iconLetter = '*'; }
        else if (node.circular) { iconClass = 'circular'; iconLetter = '↻'; }
        else if (node.path === node.name) { iconClass = 'root'; iconLetter = 'R'; }
        else if (node.typeInfo) {
            if (node.typeInfo.category === 'complexType') { iconClass = 'complex'; iconLetter = 'C'; }
            else { iconClass = 'simple'; iconLetter = 'S'; }
        }
        icon.className = `tree-icon ${iconClass}`;
        icon.textContent = iconLetter;

        // Label
        const label = document.createElement('span');
        label.className = 'tree-label';
        label.textContent = node.name;

        // Type
        const typeSpan = document.createElement('span');
        typeSpan.className = 'tree-type';
        typeSpan.textContent = node.typeName ? `: ${node.typeName}` : '';

        // Circular indicator
        if (node.circular) {
            const circBadge = document.createElement('span');
            circBadge.className = 'badge-circular';
            circBadge.textContent = '↻ ref';
            typeSpan.appendChild(circBadge);
        }

        // Badges
        const badges = document.createElement('span');
        badges.className = 'tree-badges';

        if (node.nodeKind !== 'choice') {
            const req = document.createElement('span');
            const isRequired = node.minOccurs !== '0';
            req.className = `badge-req ${isRequired ? 'required' : 'optional'}`;
            req.textContent = isRequired ? 'req' : 'opt';
            badges.appendChild(req);

            if (node.maxOccurs === 'unbounded' || parseInt(node.maxOccurs) > 1) {
                const card = document.createElement('span');
                card.className = 'badge-card';
                card.textContent = `${node.minOccurs}..${node.maxOccurs === 'unbounded' ? '∞' : node.maxOccurs}`;
                badges.appendChild(card);
            }
        }

        row.appendChild(chevron);
        row.appendChild(icon);
        row.appendChild(label);
        row.appendChild(typeSpan);
        row.appendChild(badges);
        div.appendChild(row);

        // Children
        const childrenDiv = document.createElement('div');
        childrenDiv.className = 'tree-children';
        childrenDiv.setAttribute('role', 'group');
        if (hasChildren) {
            for (const child of node.children) {
                childrenDiv.appendChild(this._createTreeNode(child, depth + 1));
            }
        }
        div.appendChild(childrenDiv);

        // Store reference
        this.allNodes.push({ el: div, row, childrenDiv, chevron, node, expanded: false, depth });

        // Events
        const nodeRef = this.allNodes[this.allNodes.length - 1];

        chevron.addEventListener('click', (e) => {
            e.stopPropagation();
            if (hasChildren) this._toggleNode(nodeRef);
        });

        row.addEventListener('click', () => {
            this.selectedIndex = this.allNodes.indexOf(nodeRef);
            this._selectNode(nodeRef);
            if (hasChildren) this._toggleNode(nodeRef);
        });

        return div;
    }

    _toggleNode(nodeRef) {
        nodeRef.expanded = !nodeRef.expanded;
        nodeRef.chevron.classList.toggle('expanded', nodeRef.expanded);
        nodeRef.childrenDiv.classList.toggle('open', nodeRef.expanded);
        nodeRef.row.setAttribute('aria-expanded', nodeRef.expanded);
    }

    _selectNode(nodeRef) {
        // Deselect previous
        this.allNodes.forEach(n => n.row.classList.remove('selected'));
        nodeRef.row.classList.add('selected');
        this.selectedNode = nodeRef.node;
        this._renderDetail(nodeRef.node);
    }

    _setAllExpanded(expanded) {
        for (const n of this.allNodes) {
            if (n.node.children && n.node.children.length > 0) {
                n.expanded = expanded;
                n.chevron.classList.toggle('expanded', expanded);
                n.childrenDiv.classList.toggle('open', expanded);
                n.row.setAttribute('aria-expanded', expanded);
            }
        }
    }

    _filterTree() {
        const query = this.searchInput.value.toLowerCase().trim();
        for (const n of this.allNodes) {
            const match = !query ||
                n.node.name.toLowerCase().includes(query) ||
                (n.node.typeName && n.node.typeName.toLowerCase().includes(query));
            n.el.style.display = match ? '' : 'none';
            n.row.classList.toggle('highlight', query && match);

            // Expand parents of matched nodes
            if (query && match) this._expandParents(n);
        }
    }

    _expandParents(nodeRef) {
        const parts = nodeRef.node.path.split('/');
        let path = '';
        for (let i = 0; i < parts.length - 1; i++) {
            path = path ? path + '/' + parts[i] : parts[i];
            const parent = this.allNodes.find(n => n.node.path === path);
            if (parent && !parent.expanded) {
                parent.expanded = true;
                parent.chevron.classList.add('expanded');
                parent.childrenDiv.classList.add('open');
                parent.row.setAttribute('aria-expanded', 'true');
            }
        }
    }

    _renderDetailEmpty() {
        this.detailPanel.innerHTML = `
      <div class="detail-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M9 12h6m-3-3v6m-7 4h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
        </svg>
        <p>Select an element from the tree to view details</p>
        <span class="detail-hint">Use ↑↓ arrow keys to navigate, ←→ to expand/collapse</span>
      </div>`;
    }

    _renderDetail(node) {
        const typeInfo = node.typeInfo;
        let html = '<div class="animate-in">';

        // Header with clickable breadcrumb
        html += `<div class="detail-header">`;
        const pathParts = node.path.split('/');
        const breadcrumbParts = pathParts.map((part, idx) => {
            const partPath = pathParts.slice(0, idx + 1).join('/');
            return `<a class="breadcrumb-link" data-path="${this._esc(partPath)}">${this._esc(part)}</a>`;
        });
        html += `<div class="detail-breadcrumb">${breadcrumbParts.join(' <span class="breadcrumb-sep">/</span> ')}</div>`;
        html += `<div class="detail-title">${this._esc(node.name)}`;
        if (typeInfo) html += ` <span class="detail-tag ${typeInfo.category === 'complexType' ? 'complex' : 'simple'}">${this._esc(typeInfo.category)}</span>`;
        if (node.circular) html += ` <span class="detail-tag circular">circular ref</span>`;
        html += `</div></div>`;

        // Info card
        html += `<div class="detail-section"><h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 16h-1v-4h-1m1-4h.01"/><circle cx="12" cy="12" r="10"/></svg> Properties</h3>`;
        html += `<div class="detail-card">`;
        html += `<div class="detail-row"><span class="detail-label">Element Name</span><span class="detail-value">${this._esc(node.name)}</span></div>`;
        html += `<div class="detail-row"><span class="detail-label">Type</span><span class="detail-value">${this._esc(node.typeName || '—')}</span></div>`;
        html += `<div class="detail-row"><span class="detail-label">XPath</span><span class="detail-value detail-xpath">${this._esc(node.path.replace(/\//g, '/'))}</span></div>`;
        html += `<div class="detail-row"><span class="detail-label">Min Occurs</span><span class="detail-value">${this._esc(node.minOccurs)}</span></div>`;
        html += `<div class="detail-row"><span class="detail-label">Max Occurs</span><span class="detail-value">${node.maxOccurs === 'unbounded' ? '∞ (unbounded)' : this._esc(node.maxOccurs)}</span></div>`;
        html += `<div class="detail-row"><span class="detail-label">Required</span><span class="detail-value">${node.minOccurs !== '0' ? '✓ Yes' : '✗ No'}</span></div>`;
        if (typeInfo && typeInfo.baseType) {
            html += `<div class="detail-row"><span class="detail-label">Base Type</span><span class="detail-value">${this._esc(typeInfo.baseType)}</span></div>`;
        }
        if (typeInfo && typeInfo.compositorType) {
            html += `<div class="detail-row"><span class="detail-label">Compositor</span><span class="detail-value">${this._esc(typeInfo.compositorType)}</span></div>`;
        }
        html += `</div></div>`;

        // Restrictions (simpleType)
        if (typeInfo && typeInfo.restrictions) {
            const r = typeInfo.restrictions;
            const hasRestrictions = Object.keys(r).length > 0;
            if (hasRestrictions) {
                html += `<div class="detail-section"><h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg> Restrictions</h3>`;
                html += `<div class="detail-card">`;
                if (r.pattern) html += `<div class="detail-row"><span class="detail-label">Pattern</span><span class="detail-value">${this._esc(r.pattern)}</span></div>`;
                if (r.minLength) html += `<div class="detail-row"><span class="detail-label">Min Length</span><span class="detail-value">${this._esc(r.minLength)}</span></div>`;
                if (r.maxLength) html += `<div class="detail-row"><span class="detail-label">Max Length</span><span class="detail-value">${this._esc(r.maxLength)}</span></div>`;
                if (r.minInclusive) html += `<div class="detail-row"><span class="detail-label">Min Inclusive</span><span class="detail-value">${this._esc(r.minInclusive)}</span></div>`;
                if (r.totalDigits) html += `<div class="detail-row"><span class="detail-label">Total Digits</span><span class="detail-value">${this._esc(r.totalDigits)}</span></div>`;
                if (r.fractionDigits) html += `<div class="detail-row"><span class="detail-label">Fraction Digits</span><span class="detail-value">${this._esc(r.fractionDigits)}</span></div>`;
                if (r.enumerations && r.enumerations.length) {
                    html += `<div class="detail-row" style="flex-direction:column;gap:8px"><span class="detail-label">Enumerations (${r.enumerations.length})</span>`;
                    html += `<div class="enum-list">${r.enumerations.map(v => `<span class="enum-chip">${this._esc(v)}</span>`).join('')}</div></div>`;
                }
                html += `</div></div>`;
            }
        }

        // Children (complexType)
        if (typeInfo && typeInfo.children && typeInfo.children.length) {
            html += `<div class="detail-section"><h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg> Child Elements (${typeInfo.children.length})</h3>`;
            html += `<div class="detail-card" style="padding:0;overflow:hidden">`;
            html += `<table class="detail-table"><thead><tr>
        <th>Name</th><th>Type</th><th>Min</th><th>Max</th><th>Required</th>
      </tr></thead><tbody>`;
            for (const child of typeInfo.children) {
                const isReq = child.minOccurs !== '0';
                const typeClickable = this.parser.types.has(child.type);
                html += `<tr>
          <td class="mono">${this._esc(child.name)}</td>
          <td>${typeClickable ? `<a class="type-link mono" data-type="${this._esc(child.type)}">${this._esc(child.type)}</a>` : `<span class="mono">${this._esc(child.type || 'xs:any')}</span>`}</td>
          <td class="mono">${this._esc(child.minOccurs)}</td>
          <td class="mono">${child.maxOccurs === 'unbounded' ? '∞' : this._esc(child.maxOccurs)}</td>
          <td><span class="badge-req ${isReq ? 'required' : 'optional'}">${isReq ? 'required' : 'optional'}</span></td>
        </tr>`;
            }
            html += `</tbody></table></div></div>`;
        }

        // Attributes
        if (typeInfo && typeInfo.attributes && typeInfo.attributes.length) {
            html += `<div class="detail-section"><h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z"/></svg> Attributes (${typeInfo.attributes.length})</h3>`;
            html += `<div class="detail-card" style="padding:0;overflow:hidden">`;
            html += `<table class="detail-table"><thead><tr><th>Name</th><th>Type</th><th>Use</th></tr></thead><tbody>`;
            for (const attr of typeInfo.attributes) {
                html += `<tr><td class="mono">${this._esc(attr.name)}</td><td class="mono">${this._esc(attr.type)}</td><td>${this._esc(attr.use)}</td></tr>`;
            }
            html += `</tbody></table></div></div>`;
        }

        html += '</div>';
        this.detailPanel.innerHTML = html;

        // Bind type links for navigation
        this.detailPanel.querySelectorAll('.type-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const typeName = link.dataset.type;
                this._navigateToType(typeName);
            });
        });

        // Bind breadcrumb links for navigation
        this.detailPanel.querySelectorAll('.breadcrumb-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const path = link.dataset.path;
                this._navigateToPath(path);
            });
        });
    }

    _navigateToType(typeName) {
        // Find the first tree node that matches this type
        const match = this.allNodes.find(n => n.node.typeName === typeName || n.node.name === typeName);
        if (match) {
            this._expandParents(match);
            this.selectedIndex = this.allNodes.indexOf(match);
            this._selectNode(match);
            match.row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    _navigateToPath(path) {
        const match = this.allNodes.find(n => n.node.path === path);
        if (match) {
            this._expandParents(match);
            this.selectedIndex = this.allNodes.indexOf(match);
            this._selectNode(match);
            match.row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    _esc(str) {
        if (str == null) return '';
        const div = document.createElement('div');
        div.textContent = String(str);
        return div.innerHTML;
    }
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => { new XSDViewer(); });
