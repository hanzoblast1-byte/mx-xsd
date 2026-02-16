import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { XMLParser } from 'fast-xml-parser';

export async function GET(request: NextRequest) {
  const file = request.nextUrl.searchParams.get('file');
  if (!file) {
    return NextResponse.json({ error: 'Missing file parameter' }, { status: 400 });
  }

  // Sanitize filename
  const safeFile = path.basename(file);
  const filePath = path.join(process.cwd(), 'public', 'xsd', safeFile);

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Schema file not found' }, { status: 404 });
  }

  const xsdText = fs.readFileSync(filePath, 'utf-8');

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    removeNSPrefix: true,
  });

  const parsed = parser.parse(xsdText);
  const schema = parsed.schema || {};

  const targetNamespace = schema['@_targetNamespace'] || '';

  // Extract root element
  const schemaElement = Array.isArray(schema.element) ? schema.element[0] : schema.element;
  const rootElement = schemaElement?.['@_name'] || 'Document';
  const rootType = schemaElement?.['@_type'] || rootElement;

  // Extract types
  const complexTypes = toArray(schema.complexType);
  const simpleTypes = toArray(schema.simpleType);

  const types: TypeEntry[] = [];
  const typeMap: Record<string, TypeEntry> = {};

  for (const ct of complexTypes) {
    const name = ct['@_name'];
    if (!name) continue;
    const entry: TypeEntry = {
      name,
      kind: 'complex',
      elements: extractElements(ct),
    };
    types.push(entry);
    typeMap[name] = entry;
  }

  for (const st of simpleTypes) {
    const name = st['@_name'];
    if (!name) continue;
    const entry: TypeEntry = {
      name,
      kind: 'simple',
      restriction: extractRestriction(st),
    };
    types.push(entry);
    typeMap[name] = entry;
  }

  return NextResponse.json({
    targetNamespace,
    rootElement,
    rootType,
    types,
    typeMap,
    totalComplexTypes: complexTypes.filter((c: Record<string, string>) => c['@_name']).length,
    totalSimpleTypes: simpleTypes.filter((s: Record<string, string>) => s['@_name']).length,
  });
}

interface TypeEntry {
  name: string;
  kind: 'complex' | 'simple';
  elements?: ElementEntry[];
  restriction?: RestrictionEntry;
}

interface ElementEntry {
  name: string;
  type: string;
  minOccurs: string;
  maxOccurs: string;
  required: boolean;
}

interface RestrictionEntry {
  base: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minInclusive?: string;
  totalDigits?: number;
  fractionDigits?: number;
  enumerations?: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toArray(val: any): any[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractElements(ct: any): ElementEntry[] {
  const elements: ElementEntry[] = [];
  const seq = ct.sequence || ct.choice || ct.all;
  if (!seq) {
    // Check complexContent/simpleContent
    const cc = ct.complexContent || ct.simpleContent;
    if (cc) {
      const ext = cc.extension || cc.restriction;
      if (ext) {
        const innerSeq = ext.sequence || ext.choice || ext.all;
        if (innerSeq) return extractElementsFromCompositor(innerSeq);
      }
    }
    return elements;
  }
  return extractElementsFromCompositor(seq);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractElementsFromCompositor(compositor: any): ElementEntry[] {
  const elements: ElementEntry[] = [];
  const els = toArray(compositor.element);
  for (const el of els) {
    const name = el['@_name'] || '';
    const type = el['@_type'] || '';
    const minOccurs = el['@_minOccurs'] ?? '1';
    const maxOccurs = el['@_maxOccurs'] ?? '1';
    elements.push({
      name,
      type,
      minOccurs: String(minOccurs),
      maxOccurs: String(maxOccurs),
      required: String(minOccurs) !== '0',
    });
  }
  return elements;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractRestriction(st: any): RestrictionEntry {
  const restriction = st.restriction || {};
  const result: RestrictionEntry = {
    base: restriction['@_base'] || '',
  };
  if (restriction.pattern) {
    const p = Array.isArray(restriction.pattern) ? restriction.pattern[0] : restriction.pattern;
    result.pattern = p['@_value'];
  }
  if (restriction.minLength) {
    const v = Array.isArray(restriction.minLength) ? restriction.minLength[0] : restriction.minLength;
    result.minLength = Number(v['@_value']);
  }
  if (restriction.maxLength) {
    const v = Array.isArray(restriction.maxLength) ? restriction.maxLength[0] : restriction.maxLength;
    result.maxLength = Number(v['@_value']);
  }
  if (restriction.minInclusive) {
    const v = Array.isArray(restriction.minInclusive) ? restriction.minInclusive[0] : restriction.minInclusive;
    result.minInclusive = v['@_value'];
  }
  if (restriction.totalDigits) {
    const v = Array.isArray(restriction.totalDigits) ? restriction.totalDigits[0] : restriction.totalDigits;
    result.totalDigits = Number(v['@_value']);
  }
  if (restriction.fractionDigits) {
    const v = Array.isArray(restriction.fractionDigits) ? restriction.fractionDigits[0] : restriction.fractionDigits;
    result.fractionDigits = Number(v['@_value']);
  }
  const enums = toArray(restriction.enumeration);
  if (enums.length) {
    result.enumerations = enums.map((e: Record<string, string>) => e['@_value']);
  }
  return result;
}
