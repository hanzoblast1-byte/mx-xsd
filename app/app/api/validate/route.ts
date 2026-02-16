import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { XMLParser } from 'fast-xml-parser';

interface ValidationError {
  type: 'error' | 'warning';
  path: string;
  message: string;
}

interface SchemaType {
  name: string;
  kind: 'complex' | 'simple';
  compositorType?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  elements?: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attributes?: any[];
  baseType?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  restriction?: any;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { xml, schemaFile } = body;

    if (!xml || !schemaFile) {
      return NextResponse.json({ error: 'Missing xml or schemaFile' }, { status: 400 });
    }

    const safeFile = path.basename(schemaFile);
    const filePath = path.join(process.cwd(), 'public', 'xsd', safeFile);

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'Schema file not found' }, { status: 404 });
    }

    const xsdText = fs.readFileSync(filePath, 'utf-8');
    const errors: ValidationError[] = [];
    let elementsChecked = 0;
    let typesValidated = 0;

    // 1. Parse XML
    const xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      removeNSPrefix: true,
      parseTagValue: false,
      trimValues: false,
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let xmlDoc: any;
    try {
      xmlDoc = xmlParser.parse(xml);
    } catch {
      errors.push({ type: 'error', path: '/', message: 'XML is not well-formed' });
      return NextResponse.json({
        valid: false,
        errors,
        stats: { totalErrors: 1, totalWarnings: 0, elementsChecked: 0, typesValidated: 0 },
        schemaInfo: null,
      });
    }

    // 2. Parse XSD
    const xsdParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      removeNSPrefix: true,
      parseTagValue: false,
    });
    const xsdDoc = xsdParser.parse(xsdText);
    const schema = xsdDoc.schema || {};
    const targetNamespace = schema['@_targetNamespace'] || '';

    // Build type map from XSD
    const typeMap = new Map<string, SchemaType>();
    const complexTypes = toArray(schema.complexType);
    const simpleTypes = toArray(schema.simpleType);

    for (const ct of complexTypes) {
      const name = ct['@_name'];
      if (!name) continue;
      typeMap.set(name, parseComplexType(ct, name));
    }

    for (const st of simpleTypes) {
      const name = st['@_name'];
      if (!name) continue;
      typeMap.set(name, parseSimpleType(st, name));
    }

    // 3. Root element check
    const schemaElement = Array.isArray(schema.element) ? schema.element[0] : schema.element;
    const rootElementName = schemaElement?.['@_name'] || 'Document';
    const rootElementType = schemaElement?.['@_type'] || rootElementName;

    if (!xmlDoc[rootElementName]) {
      errors.push({
        type: 'error',
        path: '/',
        message: `Root element '${rootElementName}' is missing. Expected <${rootElementName}>.`,
      });
      return NextResponse.json({
        valid: false,
        errors,
        stats: { totalErrors: errors.length, totalWarnings: 0, elementsChecked: 0, typesValidated: 0 },
        schemaInfo: { targetNamespace, rootElement: rootElementName, rootType: rootElementType },
      });
    }

    // 4. Namespace check
    const rootObj = xmlDoc[rootElementName];
    const xmlNamespace = rootObj?.['@_xmlns'] || '';
    if (targetNamespace && xmlNamespace && xmlNamespace !== targetNamespace) {
      errors.push({
        type: 'warning',
        path: `/${rootElementName}`,
        message: `Namespace mismatch: XML has '${xmlNamespace}', schema expects '${targetNamespace}'.`,
      });
    }

    // 5. Recursive structural + data type validation
    const visited = new Set<string>();

    function validateElement(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      xmlNode: any,
      typeName: string,
      currentPath: string
    ) {
      if (!typeName || visited.has(currentPath + ':' + typeName)) return;
      visited.add(currentPath + ':' + typeName);

      const typeInfo = typeMap.get(typeName);
      if (!typeInfo) return;

      typesValidated++;

      if (typeInfo.kind === 'complex') {
        validateComplexElement(xmlNode, typeInfo, currentPath);
      } else if (typeInfo.kind === 'simple') {
        validateSimpleValue(xmlNode, typeInfo, currentPath);
      }
    }

    function validateComplexElement(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      xmlNode: any,
      typeInfo: SchemaType,
      currentPath: string
    ) {
      if (!xmlNode || typeof xmlNode !== 'object') return;

      const elements = typeInfo.elements || [];
      const isChoice = typeInfo.compositorType === 'choice';

      if (isChoice && elements.length > 0) {
        // Choice: exactly one child must be present
        const presentChildren = elements.filter(el => xmlNode[el.name] !== undefined);
        if (presentChildren.length === 0) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Choice group requires one of: ${elements.map(e => e.name).join(', ')}`,
          });
        }
      } else {
        // Sequence: check required elements
        for (const el of elements) {
          elementsChecked++;
          const childVal = xmlNode[el.name];
          const minOccurs = parseInt(el.minOccurs || '1');
          const maxOccurs = el.maxOccurs === 'unbounded' ? Infinity : parseInt(el.maxOccurs || '1');

          if (childVal === undefined) {
            if (minOccurs > 0) {
              errors.push({
                type: 'error',
                path: `${currentPath}/${el.name}`,
                message: `Required element '${el.name}' is missing`,
              });
            }
            continue;
          }

          // Cardinality check
          const childArray = Array.isArray(childVal) ? childVal : [childVal];
          if (childArray.length < minOccurs) {
            errors.push({
              type: 'error',
              path: `${currentPath}/${el.name}`,
              message: `Element '${el.name}' occurs ${childArray.length} time(s), minimum is ${minOccurs}`,
            });
          }
          if (childArray.length > maxOccurs) {
            errors.push({
              type: 'error',
              path: `${currentPath}/${el.name}`,
              message: `Element '${el.name}' occurs ${childArray.length} time(s), maximum is ${maxOccurs}`,
            });
          }

          // Recurse into children
          for (const item of childArray) {
            if (el.type) {
              validateElement(item, el.type, `${currentPath}/${el.name}`);
            }
          }
        }
      }

      // Check for unknown elements
      const knownNames = new Set(elements.map((e: { name: string }) => e.name));
      for (const key of Object.keys(xmlNode)) {
        if (key.startsWith('@_') || key === '#text') continue;
        if (!knownNames.has(key)) {
          errors.push({
            type: 'warning',
            path: `${currentPath}/${key}`,
            message: `Unknown element '${key}' is not defined in the schema`,
          });
        }
      }

      // Attribute validation
      if (typeInfo.attributes && typeInfo.attributes.length > 0) {
        for (const attr of typeInfo.attributes) {
          const attrVal = xmlNode[`@_${attr.name}`];
          if (attrVal === undefined && attr.use === 'required') {
            errors.push({
              type: 'error',
              path: `${currentPath}/@${attr.name}`,
              message: `Required attribute '${attr.name}' is missing`,
            });
          }
          if (attrVal !== undefined && attr.type) {
            const attrType = typeMap.get(attr.type);
            if (attrType && attrType.kind === 'simple') {
              validateSimpleValue(attrVal, attrType, `${currentPath}/@${attr.name}`);
            }
          }
        }
      }
    }

    function validateSimpleValue(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      value: any,
      typeInfo: SchemaType,
      currentPath: string
    ) {
      if (value === undefined || value === null) return;
      const strVal = typeof value === 'object' ? (value['#text'] ?? '') : String(value);
      const restriction = typeInfo.restriction;
      if (!restriction) return;

      const base = restriction.base || '';

      // Pattern
      if (restriction.pattern) {
        try {
          const regex = new RegExp(`^${restriction.pattern}$`);
          if (!regex.test(strVal)) {
            errors.push({
              type: 'error',
              path: currentPath,
              message: `Value '${truncate(strVal)}' does not match pattern '${restriction.pattern}'`,
            });
          }
        } catch {
          // Skip invalid regex patterns
        }
      }

      // String length
      if (restriction.minLength !== undefined && strVal.length < parseInt(restriction.minLength)) {
        errors.push({
          type: 'error',
          path: currentPath,
          message: `Value length ${strVal.length} is less than minimum ${restriction.minLength}`,
        });
      }
      if (restriction.maxLength !== undefined && strVal.length > parseInt(restriction.maxLength)) {
        errors.push({
          type: 'error',
          path: currentPath,
          message: `Value length ${strVal.length} exceeds maximum ${restriction.maxLength}`,
        });
      }

      // Enumerations
      if (restriction.enumerations && restriction.enumerations.length > 0) {
        if (!restriction.enumerations.includes(strVal)) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Value '${truncate(strVal)}' is not in the allowed enumeration list`,
          });
        }
      }

      // Numeric constraints
      if (restriction.totalDigits !== undefined) {
        const digits = strVal.replace(/[^0-9]/g, '');
        if (digits.length > parseInt(restriction.totalDigits)) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Total digits ${digits.length} exceeds maximum ${restriction.totalDigits}`,
          });
        }
      }
      if (restriction.fractionDigits !== undefined) {
        const dotIndex = strVal.indexOf('.');
        if (dotIndex >= 0) {
          const fracLen = strVal.length - dotIndex - 1;
          if (fracLen > parseInt(restriction.fractionDigits)) {
            errors.push({
              type: 'error',
              path: currentPath,
              message: `Fraction digits ${fracLen} exceeds maximum ${restriction.fractionDigits}`,
            });
          }
        }
      }
      if (restriction.minInclusive !== undefined) {
        if (parseFloat(strVal) < parseFloat(restriction.minInclusive)) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Value ${strVal} is less than minimum ${restriction.minInclusive}`,
          });
        }
      }

      // Date/DateTime validation
      if (base === 'xs:date' || base === 'string' && restriction.pattern?.includes('\\d{4}-\\d{2}-\\d{2}')) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Value '${truncate(strVal)}' is not a valid date (expected YYYY-MM-DD)`,
          });
        }
      }
      if (base === 'xs:dateTime') {
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(strVal)) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Value '${truncate(strVal)}' is not a valid dateTime (expected ISO 8601)`,
          });
        }
      }

      // Boolean validation
      if (base === 'xs:boolean') {
        if (!['true', 'false', '1', '0'].includes(strVal)) {
          errors.push({
            type: 'error',
            path: currentPath,
            message: `Value '${truncate(strVal)}' is not a valid boolean (expected true, false, 1, 0)`,
          });
        }
      }
    }

    // Start validation from root
    validateElement(xmlDoc[rootElementName], rootElementType, `/${rootElementName}`);

    const totalErrors = errors.filter(e => e.type === 'error').length;
    const totalWarnings = errors.filter(e => e.type === 'warning').length;

    return NextResponse.json({
      valid: totalErrors === 0,
      errors,
      stats: { totalErrors, totalWarnings, elementsChecked, typesValidated },
      schemaInfo: { targetNamespace, rootElement: rootElementName, rootType: rootElementType },
    });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function truncate(str: string, len = 40): string {
  return str.length > len ? str.substring(0, len) + '...' : str;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toArray(val: any): any[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseComplexType(ct: any, name: string): SchemaType {
  const result: SchemaType = { name, kind: 'complex', elements: [], attributes: [] };

  const seq = ct.sequence;
  const choice = ct.choice;
  const all = ct.all;

  if (seq) {
    result.compositorType = 'sequence';
    result.elements = extractElements(seq);
  } else if (choice) {
    result.compositorType = 'choice';
    result.elements = extractElements(choice);
  } else if (all) {
    result.compositorType = 'all';
    result.elements = extractElements(all);
  }

  // simpleContent / complexContent
  const sc = ct.simpleContent || ct.complexContent;
  if (sc) {
    const ext = sc.extension;
    const restr = sc.restriction;
    const inner = ext || restr;
    if (inner) {
      result.baseType = inner['@_base'] || '';
      result.compositorType = ext ? 'extension' : 'restriction';
      const innerSeq = inner.sequence || inner.choice || inner.all;
      if (innerSeq) {
        result.elements = extractElements(innerSeq);
      }
      result.attributes = extractAttributes(inner);
    }
  }

  // Direct attributes
  const directAttrs = extractAttributes(ct);
  if (directAttrs.length) {
    result.attributes = [...(result.attributes || []), ...directAttrs];
  }

  return result;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseSimpleType(st: any, name: string): SchemaType {
  const restriction = st.restriction || {};
  const restr: Record<string, unknown> = {
    base: restriction['@_base'] || '',
  };

  if (restriction.pattern) {
    const p = Array.isArray(restriction.pattern) ? restriction.pattern[0] : restriction.pattern;
    restr.pattern = p['@_value'];
  }
  for (const facet of ['minLength', 'maxLength', 'minInclusive', 'maxInclusive', 'totalDigits', 'fractionDigits']) {
    if (restriction[facet]) {
      const v = Array.isArray(restriction[facet]) ? restriction[facet][0] : restriction[facet];
      restr[facet] = v['@_value'];
    }
  }
  const enums = toArray(restriction.enumeration);
  if (enums.length) {
    restr.enumerations = enums.map((e: Record<string, string>) => e['@_value']);
  }

  return { name, kind: 'simple', restriction: restr };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractElements(compositor: any): any[] {
  const els = toArray(compositor.element);
  return els.map((el: Record<string, string>) => ({
    name: el['@_name'] || '',
    type: el['@_type'] || '',
    minOccurs: el['@_minOccurs'] ?? '1',
    maxOccurs: el['@_maxOccurs'] ?? '1',
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractAttributes(node: any): any[] {
  const attrs = toArray(node.attribute);
  return attrs.map((a: Record<string, string>) => ({
    name: a['@_name'] || '',
    type: a['@_type'] || '',
    use: a['@_use'] || 'optional',
  }));
}
