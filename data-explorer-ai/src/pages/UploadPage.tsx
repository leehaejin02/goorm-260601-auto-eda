import { Loader2 } from 'lucide-react';
import { FileUploader } from '@/components/FileUploader';
import { Progress } from '@/components/ui/Progress';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import type { AnalysisStep } from '@/types/eda';

interface UploadPageProps {
  step: AnalysisStep;
  progress: number;
  statusMessage: string;
  error: string | null;
  onFileSelect: (file: File) => void;
  onSampleLoad: () => void;
}

const STEP_LABELS: Record<AnalysisStep, string> = {
  idle: '대기 중',
  uploading: 'CSV 업로드 중…',
  analyzing: 'Pandas EDA 분석 중…',
  reporting: 'GPT 보고서 생성 중…',
  done: '분석 완료',
  error: '오류 발생',
};

export function UploadPage({
  step,
  progress,
  statusMessage,
  error,
  onFileSelect,
  onSampleLoad,
}: UploadPageProps) {
  const isProcessing = step === 'uploading' || step === 'analyzing' || step === 'reporting';

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">Data Explorer AI</h1>
        <p className="mt-2 text-muted-foreground">
          CSV 업로드 → 자동 EDA → GPT 인사이트 → Markdown 보고서
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>데이터 업로드</CardTitle>
          <CardDescription>
            Mercedes-Benz, Titanic 등 Kaggle CSV 파일을 업로드하면 자동으로 탐색적 데이터 분석을 수행합니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FileUploader
            onFileSelect={onFileSelect}
            onSampleLoad={onSampleLoad}
            disabled={isProcessing}
          />
        </CardContent>
      </Card>

      {isProcessing && (
        <Card>
          <CardContent className="pt-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Loader2 className="h-4 w-4 animate-spin" />
              {STEP_LABELS[step]}
            </div>
            <Progress value={progress} />
            <p className="mt-2 text-sm text-muted-foreground">{statusMessage}</p>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}
    </div>
  );
}
