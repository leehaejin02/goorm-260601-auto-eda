import { useCallback, useState } from 'react';
import { UploadPage } from '@/pages/UploadPage';
import { AnalysisPage } from '@/pages/AnalysisPage';
import { analyzeData, fetchSampleFile, generateReport, uploadCsv } from '@/lib/api';
import type { AnalysisStep, EDAResult, ReportResponse } from '@/types/eda';

export default function App() {
  const [step, setStep] = useState<AnalysisStep>('idle');
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [eda, setEda] = useState<EDAResult | null>(null);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const runAnalysis = useCallback(async (file: File) => {
    setError(null);
    setEda(null);
    setReport(null);
    setFileName(file.name);

    try {
      setStep('uploading');
      setProgress(15);
      setStatusMessage('CSV 파일을 서버에 업로드하고 있습니다.');
      const csvContent = await file.text();
      const upload = await uploadCsv(file);

      setStep('analyzing');
      setProgress(45);
      setStatusMessage('Pandas EDA 엔진으로 데이터를 분석하고 있습니다.');
      const edaResult = await analyzeData(upload.sessionId, csvContent);
      setEda(edaResult);

      setStep('reporting');
      setProgress(75);
      setStatusMessage('GPT가 인사이트와 Markdown 보고서를 생성하고 있습니다.');
      const reportResult = await generateReport(edaResult);
      setReport(reportResult);

      if (reportResult.source === 'gpt') {
        console.info(
          '%c[Data Explorer AI] GPT API 연결 성공',
          'color:#16a34a;font-weight:bold',
          { source: reportResult.source, generatedAt: reportResult.generatedAt }
        );
      } else {
        console.warn('[Data Explorer AI] 로컬 템플릿 보고서 사용', {
          source: reportResult.source,
          gptError: reportResult.gptError,
        });
      }

      setStep('done');
      setProgress(100);
      setStatusMessage('분석이 완료되었습니다.');
    } catch (err) {
      setStep('error');
      setError(err instanceof Error ? err.message : '분석 중 오류가 발생했습니다.');
    }
  }, []);

  const handleSampleLoad = useCallback(async () => {
    try {
      const file = await fetchSampleFile();
      await runAnalysis(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : '샘플 파일 로드 실패');
      setStep('error');
    }
  }, [runAnalysis]);

  const handleReset = () => {
    setStep('idle');
    setProgress(0);
    setStatusMessage('');
    setError(null);
    setEda(null);
    setReport(null);
    setFileName('');
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="font-semibold text-primary">Data Explorer AI</div>
          <span className="text-xs text-muted-foreground">Auto EDA Copilot</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {eda && step === 'done' ? (
          <AnalysisPage eda={eda} report={report} fileName={fileName} onReset={handleReset} />
        ) : (
          <UploadPage
            step={step}
            progress={progress}
            statusMessage={statusMessage}
            error={error}
            onFileSelect={runAnalysis}
            onSampleLoad={handleSampleLoad}
          />
        )}
      </main>
    </div>
  );
}
