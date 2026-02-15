// === XSD Parser Module ===

class XSDParser {
  constructor() {
    this.types = new Map();
    this.groups = new Map();
    this.rootElements = [];
    this.doc = null;
    this.ns = 'http://www.w3.org/2001/XMLSchema';
  }

  parse(xmlText) {
    this.types.clear();
    this.groups.clear();
    this.rootElements = [];
    const parser = new DOMParser();
    this.doc = parser.parseFromString(xmlText, 'application/xml');

    const errorNode = this.doc.querySelector('parsererror');
    if (errorNode) throw new Error('Invalid XSD: ' + errorNode.textContent);

    this._extractGroups();
    this._extractTypes();
    this._extractRootElements();
    return { types: this.types, rootElements: this.rootElements };
  }

  _extractGroups() {
    const schema = this.doc.documentElement;
    for (const child of schema.children) {
      if (child.localName === 'group') {
        const name = child.getAttribute('name');
        if (!name) continue;
        const seq = this._directChild(child, 'sequence');
        const choice = this._directChild(child, 'choice');
        const all = this._directChild(child, 'all');
        const compositor = seq || choice || all;
        if (compositor) {
          this.groups.set(name, {
            compositorType: seq ? 'sequence' : choice ? 'choice' : 'all',
            elements: this._extractElements(compositor)
          });
        }
      }
    }
  }

  _extractTypes() {
    // Simple types
    const simpleTypes = this.doc.querySelectorAll('simpleType');
    for (const st of simpleTypes) {
      const name = st.getAttribute('name');
      if (!name) continue;
      this.types.set(name, this._parseSimpleType(st, name));
    }
    // Complex types
    const complexTypes = this.doc.querySelectorAll('complexType');
    for (const ct of complexTypes) {
      const name = ct.getAttribute('name');
      if (!name) continue;
      this.types.set(name, this._parseComplexType(ct, name));
    }
  }

  _parseSimpleType(node, name) {
    const info = { name, category: 'simpleType', restrictions: {} };
    const restriction = node.querySelector('restriction');
    if (restriction) {
      info.baseType = restriction.getAttribute('base') || '';
      // Enumerations
      const enums = restriction.querySelectorAll('enumeration');
      if (enums.length) info.restrictions.enumerations = [...enums].map(e => e.getAttribute('value'));
      // Pattern
      const pattern = restriction.querySelector('pattern');
      if (pattern) info.restrictions.pattern = pattern.getAttribute('value');
      // Length constraints
      for (const f of ['minLength', 'maxLength', 'minInclusive', 'maxInclusive', 'totalDigits', 'fractionDigits']) {
        const el = restriction.querySelector(f);
        if (el) info.restrictions[f] = el.getAttribute('value');
      }
    }
    return info;
  }

  _parseComplexType(node, name) {
    const info = { name, category: 'complexType', children: [], attributes: [], compositorType: null };

    // xs:sequence
    const seq = this._directChild(node, 'sequence');
    if (seq) {
      info.compositorType = 'sequence';
      info.children = this._extractElements(seq);
    }

    // xs:choice
    const choice = this._directChild(node, 'choice');
    if (choice) {
      info.compositorType = 'choice';
      info.children = this._extractElements(choice);
    }

    // xs:all
    const all = this._directChild(node, 'all');
    if (all) {
      info.compositorType = 'all';
      info.children = this._extractElements(all);
    }

    // xs:simpleContent > xs:extension
    const simpleContent = this._directChild(node, 'simpleContent');
    if (simpleContent) {
      const ext = this._directChild(simpleContent, 'extension');
      if (ext) {
        info.baseType = ext.getAttribute('base') || '';
        info.compositorType = 'extension';
        this._extractAttributes(ext, info.attributes);
      }
      const restr = this._directChild(simpleContent, 'restriction');
      if (restr) {
        info.baseType = restr.getAttribute('base') || '';
        info.compositorType = 'restriction';
        this._extractAttributes(restr, info.attributes);
      }
    }

    // xs:complexContent > xs:extension or xs:restriction
    const complexContent = this._directChild(node, 'complexContent');
    if (complexContent) {
      const ext = this._directChild(complexContent, 'extension');
      if (ext) {
        info.baseType = ext.getAttribute('base') || '';
        info.compositorType = 'extension';
        // Extension may have its own sequence/choice/all
        const extSeq = this._directChild(ext, 'sequence');
        const extChoice = this._directChild(ext, 'choice');
        const extAll = this._directChild(ext, 'all');
        if (extSeq) info.children = this._extractElements(extSeq);
        else if (extChoice) info.children = this._extractElements(extChoice);
        else if (extAll) info.children = this._extractElements(extAll);
        this._extractAttributes(ext, info.attributes);
      }
      const restr = this._directChild(complexContent, 'restriction');
      if (restr) {
        info.baseType = restr.getAttribute('base') || '';
        info.compositorType = 'restriction';
        const restrSeq = this._directChild(restr, 'sequence');
        const restrChoice = this._directChild(restr, 'choice');
        const restrAll = this._directChild(restr, 'all');
        if (restrSeq) info.children = this._extractElements(restrSeq);
        else if (restrChoice) info.children = this._extractElements(restrChoice);
        else if (restrAll) info.children = this._extractElements(restrAll);
        this._extractAttributes(restr, info.attributes);
      }
    }

    // Direct attributes on the complexType itself
    this._extractAttributes(node, info.attributes);

    // xs:any — only direct children of known compositors (not deeply nested)
    const compositor = seq || choice || all;
    if (compositor) {
      for (const child of compositor.children) {
        if (child.localName === 'any') {
          info.children.push({
            name: '(any)',
            type: 'xs:any',
            minOccurs: child.getAttribute('minOccurs') || '1',
            maxOccurs: child.getAttribute('maxOccurs') || '1',
            namespace: child.getAttribute('namespace') || '',
            processContents: child.getAttribute('processContents') || ''
          });
        }
      }
    }

    return info;
  }

  _extractAttributes(parentNode, attrList) {
    for (const child of parentNode.children) {
      if (child.localName === 'attribute') {
        attrList.push({
          name: child.getAttribute('name'),
          type: child.getAttribute('type'),
          use: child.getAttribute('use') || 'optional'
        });
      }
    }
  }

  _directChild(parent, localName) {
    for (const child of parent.children) {
      if (child.localName === localName) return child;
    }
    return null;
  }

  _extractElements(compositor) {
    const elements = [];
    for (const child of compositor.children) {
      if (child.localName === 'element') {
        elements.push({
          name: child.getAttribute('name'),
          type: child.getAttribute('type'),
          minOccurs: child.getAttribute('minOccurs') || '1',
          maxOccurs: child.getAttribute('maxOccurs') || '1'
        });
      } else if (child.localName === 'group') {
        // Resolve xs:group ref
        const ref = child.getAttribute('ref');
        if (ref) {
          const groupDef = this.groups.get(ref);
          if (groupDef) {
            elements.push(...groupDef.elements);
          }
        }
      } else if (child.localName === 'any') {
        // handled separately in _parseComplexType
      }
    }
    return elements;
  }

  _extractRootElements() {
    const schema = this.doc.documentElement;
    for (const child of schema.children) {
      if (child.localName === 'element') {
        this.rootElements.push({
          name: child.getAttribute('name'),
          type: child.getAttribute('type')
        });
      }
    }
  }

  buildTree() {
    const trees = [];
    for (const root of this.rootElements) {
      trees.push(this._buildNode(root.name, root.type, '1', '1', '', new Set()));
    }
    return trees;
  }

  _buildNode(name, typeName, minOccurs, maxOccurs, parentPath, visited) {
    const path = parentPath ? `${parentPath}/${name}` : name;
    const typeInfo = this.types.get(typeName);
    const node = {
      name,
      typeName: typeName || '',
      minOccurs,
      maxOccurs,
      path,
      children: [],
      typeInfo: typeInfo || null,
      nodeKind: 'element'
    };

    // Circular reference protection
    if (typeName && visited.has(typeName)) {
      node.nodeKind = 'element';
      node.circular = true;
      return node;
    }

    const newVisited = new Set(visited);
    if (typeName) newVisited.add(typeName);

    if (typeInfo && typeInfo.category === 'complexType') {
      // If the complex type extends a base type, include base type children first
      if (typeInfo.baseType && typeInfo.compositorType === 'extension') {
        const baseInfo = this.types.get(typeInfo.baseType);
        if (baseInfo && baseInfo.category === 'complexType' && baseInfo.children) {
          for (const child of baseInfo.children) {
            if (child.name === '(any)') {
              node.children.push({
                name: '(any)', typeName: 'xs:any',
                minOccurs: child.minOccurs, maxOccurs: child.maxOccurs,
                path: path + '/(any)', children: [], typeInfo: null, nodeKind: 'any'
              });
            } else {
              node.children.push(this._buildNode(child.name, child.type, child.minOccurs, child.maxOccurs, path, newVisited));
            }
          }
        }
      }

      if (typeInfo.compositorType === 'choice') {
        node.nodeKind = 'element';
        const choiceNode = {
          name: '«choice»',
          typeName: '',
          minOccurs: '1', maxOccurs: '1',
          path: path + '/«choice»',
          children: [],
          typeInfo: null,
          nodeKind: 'choice'
        };
        for (const child of typeInfo.children) {
          choiceNode.children.push(this._buildNode(child.name, child.type, child.minOccurs, child.maxOccurs, path, newVisited));
        }
        node.children.push(choiceNode);
      } else {
        for (const child of typeInfo.children) {
          if (child.name === '(any)') {
            node.children.push({
              name: '(any)',
              typeName: 'xs:any',
              minOccurs: child.minOccurs,
              maxOccurs: child.maxOccurs,
              path: path + '/(any)',
              children: [],
              typeInfo: null,
              nodeKind: 'any'
            });
          } else {
            node.children.push(this._buildNode(child.name, child.type, child.minOccurs, child.maxOccurs, path, newVisited));
          }
        }
      }
    }

    return node;
  }

  getTypeList() {
    return [...this.types.entries()].map(([name, info]) => ({ name, ...info }));
  }
}

window.XSDParser = XSDParser;
