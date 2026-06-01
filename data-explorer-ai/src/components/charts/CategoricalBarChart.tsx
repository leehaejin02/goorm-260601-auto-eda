import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import type { CategoricalBarData } from '@/types/eda';

interface CategoricalBarChartProps {
  data: CategoricalBarData;
  targetColumn: string;
}

export function CategoricalBarChart({ data, targetColumn }: CategoricalBarChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {data.column} vs {targetColumn} 평균
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data.categories}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis />
            <Tooltip />
            <Bar dataKey="targetMean" fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
