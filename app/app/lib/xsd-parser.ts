// === XSD Parser Module ===

export interface ChildElement {
  name: string;
  type: string;
  minOccurs: string;
  maxOccurs: string;
  namespace?: string;
  processContents?: string;
}

export interface AttributeInfo {
  name: string;
  type: string;
  use: string;
}

export interface Restrictions {
  enumerations?: string[];
  pattern?: string;
  minLength?: string;
  maxLength?: string;
  minInclusive?: string;
  maxInclusive?: string;
  totalDigits?: string;
  fractionDigits?: string;
}

export interface SimpleTypeInfo {
  name: string;
  category: 'simpleType';
  baseType?: string;
  restrictions: Restrictions;
}

export interface ComplexTypeInfo {
  name: string;
  category: 'complexType';
  compositorType: 'sequence' | 'choice' | 'all' | 'extension' | 'restriction' | null;
  baseType?: string;
  children: ChildElement[];
  attributes: AttributeInfo[];
}

export type TypeInfo = SimpleTypeInfo | ComplexTypeInfo;

export interface TreeNode {
  name: string;
  typeName: string;
  minOccurs: string;
  maxOccurs: string;
  path: string;
  children: TreeNode[];
  typeInfo: TypeInfo | null;
  nodeKind: 'element' | 'choice' | 'any';
  circular?: boolean;
}

interface GroupDef {
  compositorType: string;
  elements: ChildElement[];
}

export class XSDParser {
  types: Map<string, TypeInfo> = new Map();
  groups: Map<string, GroupDef> = new Map();
  rootElements: { name: string; type: string }[] = [];
  private doc: Document | null = null;

  parse(xmlText: string) {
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

  private _extractGroups() {
    const schema = this.doc!.documentElement;
    for (const child of Array.from(schema.children)) {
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

  private _extractTypes() {
    const simpleTypes = this.doc!.querySelectorAll('simpleType');
    for (const st of Array.from(simpleTypes)) {
      const name = st.getAttribute('name');
      if (!name) continue;
      this.types.set(name, this._parseSimpleType(st, name));
    }
    const complexTypes = this.doc!.querySelectorAll('complexType');
    for (const ct of Array.from(complexTypes)) {
      const name = ct.getAttribute('name');
      if (!name) continue;
      this.types.set(name, this._parseComplexType(ct, name));
    }
  }

  private _parseSimpleType(node: Element, name: string): SimpleTypeInfo {
    const info: SimpleTypeInfo = { name, category: 'simpleType', restrictions: {} };
    const restriction = node.querySelector('restriction');
    if (restriction) {
      info.baseType = restriction.getAttribute('base') || '';
      const enums = restriction.querySelectorAll('enumeration');
      if (enums.length) info.restrictions.enumerations = Array.from(enums).map(e => e.getAttribute('value')!);
      const pattern = restriction.querySelector('pattern');
      if (pattern) info.restrictions.pattern = pattern.getAttribute('value')!;
      for (const f of ['minLength', 'maxLength', 'minInclusive', 'maxInclusive', 'totalDigits', 'fractionDigits'] as const) {
        const el = restriction.querySelector(f);
        if (el) info.restrictions[f] = el.getAttribute('value')!;
      }
    }
    return info;
  }

  private _parseComplexType(node: Element, name: string): ComplexTypeInfo {
    const info: ComplexTypeInfo = { name, category: 'complexType', children: [], attributes: [], compositorType: null };

    const seq = this._directChild(node, 'sequence');
    if (seq) { info.compositorType = 'sequence'; info.children = this._extractElements(seq); }

    const choice = this._directChild(node, 'choice');
    if (choice) { info.compositorType = 'choice'; info.children = this._extractElements(choice); }

    const all = this._directChild(node, 'all');
    if (all) { info.compositorType = 'all'; info.children = this._extractElements(all); }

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

    const complexContent = this._directChild(node, 'complexContent');
    if (complexContent) {
      const ext = this._directChild(complexContent, 'extension');
      if (ext) {
        info.baseType = ext.getAttribute('base') || '';
        info.compositorType = 'extension';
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

    this._extractAttributes(node, info.attributes);

    const compositor = seq || choice || all;
    if (compositor) {
      for (const child of Array.from(compositor.children)) {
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

  private _extractAttributes(parentNode: Element, attrList: AttributeInfo[]) {
    for (const child of Array.from(parentNode.children)) {
      if (child.localName === 'attribute') {
        attrList.push({
          name: child.getAttribute('name') || '',
          type: child.getAttribute('type') || '',
          use: child.getAttribute('use') || 'optional'
        });
      }
    }
  }

  private _directChild(parent: Element, localName: string): Element | null {
    for (const child of Array.from(parent.children)) {
      if (child.localName === localName) return child;
    }
    return null;
  }

  private _extractElements(compositor: Element): ChildElement[] {
    const elements: ChildElement[] = [];
    for (const child of Array.from(compositor.children)) {
      if (child.localName === 'element') {
        elements.push({
          name: child.getAttribute('name') || '',
          type: child.getAttribute('type') || '',
          minOccurs: child.getAttribute('minOccurs') || '1',
          maxOccurs: child.getAttribute('maxOccurs') || '1'
        });
      } else if (child.localName === 'group') {
        const ref = child.getAttribute('ref');
        if (ref) {
          const groupDef = this.groups.get(ref);
          if (groupDef) elements.push(...groupDef.elements);
        }
      }
    }
    return elements;
  }

  private _extractRootElements() {
    const schema = this.doc!.documentElement;
    for (const child of Array.from(schema.children)) {
      if (child.localName === 'element') {
        this.rootElements.push({
          name: child.getAttribute('name') || '',
          type: child.getAttribute('type') || ''
        });
      }
    }
  }

  buildTree(): TreeNode[] {
    const trees: TreeNode[] = [];
    for (const root of this.rootElements) {
      trees.push(this._buildNode(root.name, root.type, '1', '1', '', new Set()));
    }
    return trees;
  }

  private _buildNode(name: string, typeName: string, minOccurs: string, maxOccurs: string, parentPath: string, visited: Set<string>): TreeNode {
    const path = parentPath ? `${parentPath}/${name}` : name;
    const typeInfo = this.types.get(typeName) || null;
    const node: TreeNode = {
      name,
      typeName: typeName || '',
      minOccurs,
      maxOccurs,
      path,
      children: [],
      typeInfo,
      nodeKind: 'element'
    };

    if (typeName && visited.has(typeName)) {
      node.circular = true;
      return node;
    }

    const newVisited = new Set(visited);
    if (typeName) newVisited.add(typeName);

    if (typeInfo && typeInfo.category === 'complexType') {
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
        const choiceNode: TreeNode = {
          name: '\u00ABchoice\u00BB',
          typeName: '',
          minOccurs: '1', maxOccurs: '1',
          path: path + '/\u00ABchoice\u00BB',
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

    return node;
  }

  getTypeList() {
    return Array.from(this.types.entries()).map(([, info]) => info);
  }
}
