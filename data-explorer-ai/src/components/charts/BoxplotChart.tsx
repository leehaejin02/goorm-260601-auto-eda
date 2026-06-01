import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import type { BoxplotData } from '@/types/eda';

interface BoxplotChartProps {
  data: BoxplotData;
}

export function BoxplotChart({ data }: BoxplotChartProps) {
  const iqr = data.q3 - data.q1;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{data.column} 박스플롯 통계</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            <Stat label="Min" value={data.min} />
            <Stat label="Q1" value={data.q1} />
            <Stat label="Median" value={data.median} />
            <Stat label="Q3" value={data.q3} />
            <Stat label="Max" value={data.max} />
            <Stat label="IQR" value={iqr} />
          </div>
          <p className="text-muted-foreground">이상치: {data.outlierCount}개</p>
          <div className="relative h-12 rounded bg-secondary">
            <div
              className="absolute top-1/2 h-6 -translate-y-1/2 rounded bg-primary/30"
              style={{ left: '20%', width: '60%' }}
            />
            <div
              className="absolute top-1/2 h-8 w-1 -translate-y-1/2 bg-primary"
              style={{ left: '50%' }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-semibold">{value.toFixed(4)}</div>
    </div>
  );
}
