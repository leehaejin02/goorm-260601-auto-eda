import type { EDAResult, ReportResponse } from '@/types/eda';

function formatOpenAIError(message: string): string {
  if (/429|quota|exceeded your current quota/i.test(message)) {
    return 'OpenAI API 사용 한도(quota)를 초과했습니다. [OpenAI Billing](https://platform.openai.com/account/billing)에서 결제/크레딧을 확인해 주세요.';
  }
  if (/401|invalid.*api.*key|incorrect api key/i.test(message)) {
    return 'OPENAI_API_KEY가 유효하지 않습니다. .env 파일의 API 키를 확인해 주세요.';
  }
  if (/sk-your-key-here|not configured/i.test(message)) {
    return 'OPENAI_API_KEY가 설정되지 않았습니다. .env 파일에 API 키를 입력해 주세요.';
  }
  return message;
}

export function buildFallbackReport(eda: EDAResult, gptError?: string): ReportResponse {
  const { overview, quality, statistics, mlHints } = eda;
  const target = statistics.target;
  const missingSummary =
    quality.missing.length === 0
      ? '결측치가 없습니다.'
      : `${quality.missing.length}개 컬럼에 결측치 존재 (총 ${quality.totalMissingCells}개 셀)`;

  const outlierSummary =
    quality.outliers.length === 0
      ? 'IQR 기준 이상치가 감지된 컬럼이 없습니다.'
      : `상위 이상치 컬럼: ${quality.outliers
          .slice(0, 3)
          .map((o) => `${o.column}(${o.count}개)`)
          .join(', ')}`;

  const catSummary = statistics.categorical
    .slice(0, 5)
    .map((c) => `- **${c.column}**: ${c.uniqueCount}개 범주, 최빈값 \`${c.topValues[0]?.value ?? 'N/A'}\``)
    .join('\n');

  const insights = [
    `데이터셋은 ${overview.rows}행 × ${overview.columns}열 구조입니다.`,
    missingSummary,
    quality.duplicateRows > 0
      ? `중복 행 ${quality.duplicateRows}개가 있습니다.`
      : '중복 행이 없습니다.',
    outlierSummary,
    target
      ? `타겟 변수 \`${target.column}\` 평균 ${target.mean}, 범위 ${target.min}~${target.max}`
      : '타겟 변수가 자동 감지되지 않았습니다.',
    `수치형 ${overview.dtypes.int64 + overview.dtypes.float64}개, 범주형 ${overview.dtypes.object}개 컬럼`,
    `Binary feature 비율: ${(mlHints.binaryFeatureRatio * 100).toFixed(1)}%`,
    mlHints.suggestedStrategy,
    statistics.categorical.length > 0
      ? `범주형 피처 ${statistics.categorical.length}개 — X0~X8 등 인코딩 검토 필요`
      : '범주형 피처 분석 완료',
    gptError
      ? 'GPT 보고서는 API 한도 문제로 로컬 템플릿 보고서로 대체되었습니다.'
      : '로컬 EDA 템플릿 기반 보고서입니다.',
  ].slice(0, 10);

  const gptNotice = gptError
    ? `\n> **GPT 보고서 생성 실패:** ${formatOpenAIError(gptError)}\n`
    : '';

  const reportMarkdown = `# EDA Report (로컬 템플릿)
${gptNotice}
## 1. Executive Summary

${overview.rows}행, ${overview.columns}열 데이터셋에 대한 자동 EDA가 완료되었습니다.${
    target ? ` 타겟 변수는 \`${target.column}\`입니다.` : ''
  } 데이터 품질은 ${quality.missing.length === 0 && quality.duplicateRows === 0 ? '양호' : '일부 개선 필요'}합니다.

## 2. Dataset Overview

| 항목 | 값 |
|------|-----|
| 행 수 | ${overview.rows} |
| 열 수 | ${overview.columns} |
| int64 | ${overview.dtypes.int64} |
| float64 | ${overview.dtypes.float64} |
| object | ${overview.dtypes.object} |
| 타겟 | ${overview.targetColumn ?? '미감지'} |

## 3. Data Quality Assessment

- **결측치:** ${missingSummary}
- **중복 행:** ${quality.duplicateRows}개
- **이상치 (IQR):** ${outlierSummary}

## 4. Feature Analysis

### 타겟 변수
${
  target
    ? `- 컬럼: \`${target.column}\`
- Mean: ${target.mean}, Std: ${target.std}
- Min: ${target.min}, Max: ${target.max}
- 이상치 (>${target.outlierThreshold}): ${target.outlierCount}개`
    : '- 타겟 변수 미감지'
}

### 범주형 변수 (상위)
${catSummary || '- 범주형 컬럼 없음'}

## 5. Correlation Analysis

${
  eda.charts.correlation
    ? `상위 ${eda.charts.correlation.columns.length}개 수치형 컬럼 간 상관관계를 분석했습니다. Charts 탭에서 히트맵을 확인하세요.`
    : '상관관계 분석에 필요한 수치형 컬럼이 부족합니다.'
}

## 6. Key Findings

${insights.map((item, i) => `${i + 1}. ${item}`).join('\n')}

## 7. Recommendations

- ${mlHints.suggestedStrategy}
- GPT 기반 상세 해석이 필요하면 OpenAI API 크레딧 충전 후 다시 분석하세요.
- Charts/Features 탭에서 시각화와 통계를 추가로 확인하세요.
`;

  return {
    insights,
    reportMarkdown,
    generatedAt: new Date().toISOString(),
    source: 'fallback',
    gptError: gptError ? formatOpenAIError(gptError) : undefined,
  };
}

export function isPlaceholderApiKey(key?: string): boolean {
  if (!key || key.trim().length < 10) return true;
  return key === 'sk-your-key-here';
}
