import cors from 'cors';
import express from 'express';
import fs from 'fs';
import { randomUUID } from 'crypto';
import path from 'path';
import { spawn } from 'child_process';
import OpenAI from 'openai';
import { buildFallbackReport, isPlaceholderApiKey } from './fallback-report';
import { createLlmClient, resolveModel } from './llm-client';
import type { EDAResult } from '../src/types/eda';

const app = express();
const PORT = 3000;
const TMP_DIR = path.join(process.cwd(), '.tmp');
const PYTHON_SCRIPT = path.join(process.cwd(), 'python', 'eda_engine.py');

app.use(cors());
app.use(express.json({ limit: '2mb' }));

function ensureTmpDir() {
  if (!fs.existsSync(TMP_DIR)) {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  }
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

function parseMultipart(body: Buffer, boundary: string): { filename: string; content: Buffer } | null {
  const parts = body.toString('binary').split(`--${boundary}`);
  for (const part of parts) {
    if (!part.includes('filename=')) continue;
    const filenameMatch = part.match(/filename="([^"]+)"/);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (!filenameMatch || headerEnd === -1) continue;
    const contentBinary = part.slice(headerEnd + 4);
    const trimmed = contentBinary.replace(/\r\n--$/, '').replace(/\r\n$/, '');
    return { filename: filenameMatch[1], content: Buffer.from(trimmed, 'binary') };
  }
  return null;
}

app.post('/api/upload', express.raw({ type: '*/*', limit: '10mb' }), (req, res) => {
  try {
    const contentType = req.headers['content-type'] || '';
    const boundaryMatch = contentType.match(/boundary=(.+)/);
    if (!boundaryMatch) {
      return res.status(400).json({ error: 'Missing boundary' });
    }

    const parsed = parseMultipart(req.body as Buffer, boundaryMatch[1]);
    if (!parsed) {
      return res.status(400).json({ error: 'No file found in upload' });
    }

    if (!parsed.filename.toLowerCase().endsWith('.csv')) {
      return res.status(400).json({ error: 'Only CSV files are supported' });
    }

    const csvContent = parsed.content.toString('utf-8');
    ensureTmpDir();
    const sessionId = randomUUID();
    fs.writeFileSync(path.join(TMP_DIR, `${sessionId}.csv`), csvContent, 'utf-8');

    return res.json({
      sessionId,
      fileName: parsed.filename,
      rowCount: countCsvRows(csvContent),
      columnCount: countCsvColumns(csvContent),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/analyze', express.json({ limit: '11mb' }), async (req, res) => {
  try {
    const { sessionId, csvContent } = req.body as { sessionId?: string; csvContent?: string };
    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    ensureTmpDir();
    const csvPath = path.join(TMP_DIR, `${sessionId}.csv`);
    if (!fs.existsSync(csvPath)) {
      if (!csvContent?.trim()) {
        return res.status(404).json({ error: 'Session not found. Please upload the file again.' });
      }
      fs.writeFileSync(csvPath, csvContent, 'utf-8');
    }

    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    const child = spawn(pythonCmd, [PYTHON_SCRIPT, csvPath], { cwd: path.join(process.cwd(), 'python') });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

    child.on('close', (code) => {
      if (code !== 0) {
        return res.status(500).json({ error: stderr || 'Python EDA failed' });
      }
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          return res.status(500).json({ error: result.error });
        }
        return res.json(result);
      } catch {
        return res.status(500).json({ error: 'Invalid EDA output' });
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Analysis failed';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/report', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  const { edaResult } = req.body as { edaResult?: EDAResult };

  if (!edaResult) {
    return res.status(400).json({ error: 'edaResult is required' });
  }

  if (isPlaceholderApiKey(apiKey)) {
    return res.json(buildFallbackReport(edaResult, 'OPENAI_API_KEY is not configured'));
  }

  try {
    const openai = createLlmClient(apiKey);
    const model = resolveModel(apiKey);

    const summary = JSON.stringify(edaResult, null, 2);
    const completion = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: 'system',
          content:
            'You are a senior data analyst who writes clear, actionable EDA reports in Korean Markdown.',
        },
        {
          role: 'user',
          content: `당신은 Senior Data Analyst입니다. 아래 EDA 결과를 분석하고 한국어 Markdown 보고서를 작성하세요.

## 필수 섹션
1. Executive Summary
2. Dataset Overview
3. Data Quality Assessment
4. Feature Analysis
5. Correlation Analysis
6. Key Findings (인사이트 10개)
7. Recommendations

## EDA 결과
${summary}`,
        },
      ],
      temperature: 0.4,
    });

    const reportMarkdown = completion.choices[0]?.message?.content?.trim() || '';
    const insights = reportMarkdown
      .split('\n')
      .filter((line) => /^\s*(?:\d+[\.\)]|[-*])\s+/.test(line))
      .map((line) => line.replace(/^\s*(?:\d+[\.\)]|[-*])\s+/, '').trim())
      .slice(0, 10);

    return res.json({
      insights: insights.length ? insights : ['EDA 분석이 완료되었습니다.'],
      reportMarkdown,
      generatedAt: new Date().toISOString(),
      source: 'gpt',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Report generation failed';
    console.warn('[report] GPT failed, using fallback:', message);
    return res.json(buildFallbackReport(edaResult, message));
  }
});

ensureTmpDir();
app.listen(PORT, () => {
  console.log(`Dev API server running at http://localhost:${PORT}`);
});
