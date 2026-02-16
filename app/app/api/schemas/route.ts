import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { parseSchemaFilename } from '../../lib/schema-descriptions';

export async function GET() {
  const xsdDir = path.join(process.cwd(), 'public', 'xsd');
  const files = fs.readdirSync(xsdDir).filter(f => f.endsWith('.xsd')).sort();

  const schemas = files.map(f => parseSchemaFilename(f)).filter(Boolean);

  const grouped: Record<string, typeof schemas> = {};
  for (const schema of schemas) {
    if (!schema) continue;
    if (!grouped[schema.category]) grouped[schema.category] = [];
    grouped[schema.category].push(schema);
  }

  return NextResponse.json({ schemas, grouped });
}
