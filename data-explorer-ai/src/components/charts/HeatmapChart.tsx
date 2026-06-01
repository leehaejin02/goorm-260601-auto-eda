import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import type { CorrelationData } from '@/types/eda';

interface HeatmapChartProps {
  data: CorrelationData;
}

function getColor(value: number): string {
  if (value >= 0.7) return '#1d4ed8';
  if (value >= 0.3) return '#60a5fa';
  if (value >= -0.3) return '#e5e7eb';
  if (value >= -0.7) return '#f87171';
  return '#dc2626';
}

export function HeatmapChart({ data }: HeatmapChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">상관관계 히트맵</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-xs">
          <thead>
            <tr>
              <th className="p-1 text-left" />
              {data.columns.map((col) => (
                <th key={col} className="p-1 font-medium">
                  {col.length > 8 ? `${col.slice(0, 8)}…` : col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.columns.map((rowCol, rowIndex) => (
              <tr key={rowCol}>
                <td className="p-1 font-medium">{rowCol.length > 8 ? `${rowCol.slice(0, 8)}…` : rowCol}</td>
                {data.matrix[rowIndex].map((value, colIndex) => (
                  <td key={`${rowIndex}-${colIndex}`} className="p-1">
                    <div
                      className="flex h-8 items-center justify-center rounded text-[10px] font-medium"
                      style={{ backgroundColor: getColor(value), color: Math.abs(value) > 0.3 ? '#fff' : '#374151' }}
                      title={`${rowCol} vs ${data.columns[colIndex]}: ${value}`}
                    >
                      {value.toFixed(2)}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
