import { Database, Columns3, Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { EDAResult } from '@/types/eda';

interface SummaryCardProps {
  eda: EDAResult;
  fileName?: string;
}

export function SummaryCard({ eda, fileName }: SummaryCardProps) {
  const { overview } = eda;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">데이터셋</CardTitle>
          <Database className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{overview.rows.toLocaleString()}행</div>
          <p className="text-xs text-muted-foreground">{fileName || '업로드된 CSV'}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">컬럼</CardTitle>
          <Columns3 className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{overview.columns}</div>
          <div className="mt-2 flex flex-wrap gap-1">
            <Badge variant="secondary">int: {overview.dtypes.int64}</Badge>
            <Badge variant="secondary">float: {overview.dtypes.float64}</Badge>
            <Badge variant="secondary">object: {overview.dtypes.object}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">타겟 변수</CardTitle>
          <Target className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{overview.targetColumn || '미감지'}</div>
          <p className="text-xs text-muted-foreground">
            {overview.targetColumn ? '자동 감지됨' : 'y/target/label 컬럼 없음'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
