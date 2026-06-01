import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Download, RotateCcw } from 'lucide-react';
import { SummaryCard } from '@/components/SummaryCard';
import { InsightPanel } from '@/components/InsightPanel';
import { HistogramChart } from '@/components/charts/HistogramChart';
import { HeatmapChart } from '@/components/charts/HeatmapChart';
import { BoxplotChart } from '@/components/charts/BoxplotChart';
import { CategoricalBarChart } from '@/components/charts/CategoricalBarChart';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { EDAResult, ReportResponse } from '@/types/eda';

interface AnalysisPageProps {
  eda: EDAResult;
  report: ReportResponse | null;
  fileName?: string;
  onReset: () => void;
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'quality', label: 'Quality' },
  { id: 'features', label: 'Features' },
  { id: 'charts', label: 'Charts' },
  { id: 'insights', label: 'Insights' },
  { id: 'report', label: 'Report' },
];

export function AnalysisPage({ eda, report, fileName, onReset }: AnalysisPageProps) {
  const [activeTab, setActiveTab] = useState('overview');

  const downloadReport = () => {
    if (!report?.reportMarkdown) return;
    const blob = new Blob([report.reportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eda-report-${new Date().toISOString().slice(0, 10)}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">분석 결과</h2>
          <p className="text-sm text-muted-foreground">{fileName}</p>
        </div>
        <Button variant="outline" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          새 분석
        </Button>
      </div>

      {report?.source === 'fallback' && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>GPT 보고서 대신 로컬 템플릿 보고서를 표시합니다.</strong>
          {report.gptError && <p className="mt-1">{report.gptError}</p>}
        </div>
      )}

      {report?.source === 'gpt' && (
        <div className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
          <strong>OpenRouter / GPT API 연결됨</strong>
          <p className="mt-1">Report·Insights 탭 내용이 AI가 생성한 보고서입니다.</p>
        </div>
      )}

      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <SummaryCard eda={eda} fileName={fileName} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">데이터 미리보기</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    {Object.keys(eda.overview.preview[0] || {}).slice(0, 8).map((col) => (
                      <th key={col} className="p-2 text-left font-medium">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {eda.overview.preview.map((row, index) => (
                    <tr key={index} className="border-b">
                      {Object.keys(row)
                        .slice(0, 8)
                        .map((col) => (
                          <td key={col} className="p-2">
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'quality' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">결측치</CardTitle>
            </CardHeader>
            <CardContent>
              {eda.quality.missing.length === 0 ? (
                <p className="text-sm text-muted-foreground">결측치가 없습니다.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="p-2 text-left">컬럼</th>
                      <th className="p-2 text-right">개수</th>
                      <th className="p-2 text-right">비율(%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eda.quality.missing.map((item) => (
                      <tr key={item.column} className="border-b">
                        <td className="p-2">{item.column}</td>
                        <td className="p-2 text-right">{item.count}</td>
                        <td className="p-2 text-right">{item.rate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">품질 요약</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>중복 행: <strong>{eda.quality.duplicateRows}</strong></p>
              <p>결측 셀: <strong>{eda.quality.totalMissingCells}</strong></p>
              <div>
                <p className="mb-2 font-medium">IQR 이상치 (상위)</p>
                {eda.quality.outliers.slice(0, 5).map((item) => (
                  <div key={item.column} className="flex justify-between border-b py-1">
                    <span>{item.column}</span>
                    <Badge variant="outline">{item.count}개 ({item.rate}%)</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'features' && (
        <div className="space-y-6">
          {eda.statistics.target && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">타겟 변수 ({eda.statistics.target.column})</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                <Stat label="Mean" value={eda.statistics.target.mean} />
                <Stat label="Std" value={eda.statistics.target.std} />
                <Stat label="Min" value={eda.statistics.target.min} />
                <Stat label="Max" value={eda.statistics.target.max} />
                <Stat label="Outliers" value={eda.statistics.target.outlierCount} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">수치형 변수</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="p-2 text-left">Column</th>
                    <th className="p-2 text-right">Mean</th>
                    <th className="p-2 text-right">Std</th>
                    <th className="p-2 text-right">Skew</th>
                  </tr>
                </thead>
                <tbody>
                  {eda.statistics.numeric.map((item) => (
                    <tr key={item.column} className="border-b">
                      <td className="p-2">{item.column}</td>
                      <td className="p-2 text-right">{item.mean}</td>
                      <td className="p-2 text-right">{item.std}</td>
                      <td className="p-2 text-right">{item.skewness}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">범주형 변수</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {eda.statistics.categorical.map((item) => (
                <div key={item.column} className="rounded border p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-medium">{item.column}</span>
                    <Badge variant="secondary">{item.uniqueCount} unique</Badge>
                    {item.highCardinality && <Badge variant="destructive">High cardinality</Badge>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.topValues.map((v) => (
                      <Badge key={v.value} variant="outline">
                        {v.value}: {v.count}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">ML 전략 힌트</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <p>Binary feature ratio: {eda.mlHints.binaryFeatureRatio}</p>
              <p className="mt-2">{eda.mlHints.suggestedStrategy}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'charts' && (
        <div className="grid gap-4 md:grid-cols-2">
          {eda.charts.histograms.map((item) => (
            <HistogramChart key={item.column} data={item} />
          ))}
          {eda.charts.correlation && (
            <div className="md:col-span-2">
              <HeatmapChart data={eda.charts.correlation} />
            </div>
          )}
          {eda.charts.boxplots.map((item) => (
            <BoxplotChart key={item.column} data={item} />
          ))}
          {eda.charts.categoricalBars.map((item) => (
            <CategoricalBarChart
              key={item.column}
              data={item}
              targetColumn={eda.overview.targetColumn || 'target'}
            />
          ))}
        </div>
      )}

      {activeTab === 'insights' && (
        <div>
          {report ? (
            <InsightPanel insights={report.insights} />
          ) : (
            <Card>
              <CardContent className="pt-6 text-sm text-muted-foreground">
                GPT 보고서가 아직 생성되지 않았습니다.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'report' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Markdown 보고서</CardTitle>
            {report && (
              <Button variant="outline" size="sm" onClick={downloadReport}>
                <Download className="h-4 w-4" />
                .md 다운로드
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {report ? (
              <article className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{report.reportMarkdown}</ReactMarkdown>
              </article>
            ) : (
              <p className="text-sm text-muted-foreground">보고서를 생성하는 중이거나 API 키가 필요합니다.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}
