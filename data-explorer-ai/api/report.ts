import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { EDAResult } from '../src/types/eda';
import { buildFallbackReport, isPlaceholderApiKey } from '../server/fallback-report';
import { createLlmClient, resolveModel } from '../server/llm-client';

const MERCEDES_CONTEXT = `
Reference analysis flow (Mercedes-Benz Greener Manufacturing dataset):
- Target variable 'y' is test duration in seconds; check for extreme outliers above ~180s.
- Categorical features X0-X8 are high-importance; majority of columns are binary (0/1) flags.
- Small row count with many features suggests overfitting risk; prefer regularized tree models.
`;

function buildPrompt(eda: EDAResult): string {
  const summary = {
    overview: eda.overview,
    quality: {
      missingCount: eda.quality.missing.length,
      topMissing: eda.quality.missing.slice(0, 5),
      duplicateRows: eda.quality.duplicateRows,
      topOutliers: eda.quality.outliers.slice(0, 5),
    },
    target: eda.statistics.target,
    topNumeric: eda.statistics.numeric.slice(0, 5),
    topCategorical: eda.statistics.categorical.slice(0, 5),
    correlation: eda.charts.correlation
      ? {
          columns: eda.charts.correlation.columns,
          samplePairs: eda.charts.correlation.columns.slice(0, 5).map((col, i) => ({
            column: col,
            correlations: eda.charts.correlation!.matrix[i]?.slice(0, 5),
          })),
        }
      : null,
    mlHints: eda.mlHints,
  };

  return `당신은 Senior Data Analyst입니다.

${MERCEDES_CONTEXT}

아래 EDA 결과 JSON을 분석하고 한국어 Markdown 보고서를 작성하세요.

## 필수 섹션
1. Executive Summary
2. Dataset Overview
3. Data Quality Assessment
4. Feature Analysis
5. Correlation Analysis
6. Key Findings (인사이트 10개를 번호 목록으로)
7. Recommendations (머신러닝 적용 전략 포함)

## EDA 결과
${JSON.stringify(summary, null, 2)}

보고서만 출력하세요.`;
}

function extractInsights(markdown: string): string[] {
  const lines = markdown.split('\n');
  const insights: string[] = [];
  let inFindings = false;

  for (const line of lines) {
    if (/key findings|주요.*인사이트|핵심.*발견/i.test(line)) {
      inFindings = true;
      continue;
    }
    if (inFindings && /^#{1,3}\s/.test(line) && !/key findings|주요|핵심/i.test(line)) {
      break;
    }
    if (inFindings) {
      const match = line.match(/^\s*(?:\d+[\.\)]|[-*])\s+(.+)/);
      if (match) {
        insights.push(match[1].trim());
      }
    }
  }

  if (insights.length === 0) {
    return [
      '데이터 구조와 품질을 확인했습니다.',
      '타겟 변수와 주요 피처 분포를 분석했습니다.',
      '추가 모델링 전 전처리가 필요할 수 있습니다.',
    ];
  }

  return insights.slice(0, 10);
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

  const apiKey = process.env.OPENAI_API_KEY;

  try {
    const { edaResult } = req.body as { edaResult?: EDAResult };
    if (!edaResult) {
      return res.status(400).json({ error: 'edaResult is required' });
    }

    if (isPlaceholderApiKey(apiKey) || !apiKey) {
      return res.status(200).json(buildFallbackReport(edaResult, 'OPENAI_API_KEY is not configured'));
    }

    const openai = createLlmClient(apiKey);
    const model = resolveModel(apiKey);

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
          content: buildPrompt(edaResult),
        },
      ],
      temperature: 0.4,
    });

    const reportMarkdown = completion.choices[0]?.message?.content?.trim() || '';
    const insights = extractInsights(reportMarkdown);

    return res.status(200).json({
      insights,
      reportMarkdown,
      generatedAt: new Date().toISOString(),
      source: 'gpt',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Report generation failed';
    const { edaResult } = req.body as { edaResult?: EDAResult };
    if (edaResult) {
      return res.status(200).json(buildFallbackReport(edaResult, message));
    }
    return res.status(500).json({ error: message });
  }
}
