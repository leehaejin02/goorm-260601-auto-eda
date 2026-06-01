import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const TMP_DIR = process.env.VERCEL ? '/tmp' : path.join(process.cwd(), '.tmp');

function ensureTmpDir() {
  if (!fs.existsSync(TMP_DIR)) {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  }
}

function parseMultipart(body: Buffer, boundary: string): { filename: string; content: Buffer } | null {
  const parts = body.toString('binary').split(`--${boundary}`);
  for (const part of parts) {
    if (!part.includes('filename=')) continue;
    const filenameMatch = part.match(/filename="([^"]+)"/);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (!filenameMatch || headerEnd === -1) continue;

    const contentBinary = part.slice(headerEnd + 4);
    const trimmed = contentBinary.replace(/\r\n--$/, '').replace(/\r\n$/, '');
    return {
      filename: filenameMatch[1],
      content: Buffer.from(trimmed, 'binary'),
    };
  }
  return null;
}

function countCsvRows(content: string): number {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  return Math.max(0, lines.length - 1);
}

function countCsvColumns(content: string): number {
  const firstLine = content.split(/\r?\n/)[0];
  if (!firstLine) return 0;
  return firstLine.split(',').length;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      return res.status(400).json({ error: 'Expected multipart/form-data' });
    }

    const boundaryMatch = contentType.match(/boundary=(.+)/);
    if (!boundaryMatch) {
      return res.status(400).json({ error: 'Missing boundary' });
    }

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => resolve());
      req.on('error', reject);
    });

    const body = Buffer.concat(chunks);
    if (body.length > MAX_FILE_SIZE) {
      return res.status(400).json({ error: 'File exceeds 10MB limit' });
    }

    const parsed = parseMultipart(body, boundaryMatch[1]);
    if (!parsed) {
      return res.status(400).json({ error: 'No file found in upload' });
    }

    if (!parsed.filename.toLowerCase().endsWith('.csv')) {
      return res.status(400).json({ error: 'Only CSV files are supported' });
    }

    const csvContent = parsed.content.toString('utf-8');
    if (!csvContent.trim()) {
      return res.status(400).json({ error: 'Empty CSV file' });
    }

    ensureTmpDir();
    const sessionId = randomUUID();
    const filePath = path.join(TMP_DIR, `${sessionId}.csv`);
    fs.writeFileSync(filePath, csvContent, 'utf-8');

    return res.status(200).json({
      sessionId,
      fileName: parsed.filename,
      rowCount: countCsvRows(csvContent),
      columnCount: countCsvColumns(csvContent),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    return res.status(500).json({ error: message });
  }
}
