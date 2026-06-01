export interface DtypeSummary {
  int64: number;
  float64: number;
  object: number;
  other: number;
}

export interface MissingEntry {
  column: string;
  count: number;
  rate: number;
}

export interface OutlierEntry {
  column: string;
  count: number;
  rate: number;
  lowerBound: number;
  upperBound: number;
}

export interface NumericStats {
  column: string;
  count: number;
  mean: number;
  std: number;
  min: number;
  q25: number;
  median: number;
  q75: number;
  max: number;
  skewness: number;
}

export interface CategoricalStats {
  column: string;
  uniqueCount: number;
  highCardinality: boolean;
  topValues: { value: string; count: number; rate: number }[];
}

export interface TargetStats {
  column: string;
  mean: number;
  std: number;
  min: number;
  max: number;
  outlierCount: number;
  outlierThreshold: number;
  sortedValues: number[];
}

export interface HistogramData {
  column: string;
  bins: { label: string; count: number }[];
}

export interface CorrelationData {
  columns: string[];
  matrix: number[][];
}

export interface BoxplotData {
  column: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  outlierCount: number;
}

export interface CategoricalBarData {
  column: string;
  categories: { label: string; targetMean: number; count: number }[];
}

export interface EDAResult {
  overview: {
    rows: number;
    columns: number;
    dtypes: DtypeSummary;
    preview: Record<string, unknown>[];
    targetColumn: string | null;
    columnNames: string[];
  };
  quality: {
    missing: MissingEntry[];
    totalMissingCells: number;
    duplicateRows: number;
    outliers: OutlierEntry[];
  };
  statistics: {
    numeric: NumericStats[];
    categorical: CategoricalStats[];
    target: TargetStats | null;
  };
  charts: {
    histograms: HistogramData[];
    correlation: CorrelationData | null;
    boxplots: BoxplotData[];
    categoricalBars: CategoricalBarData[];
  };
  mlHints: {
    highCardinalityCols: string[];
    binaryFeatureRatio: number;
    suggestedStrategy: string;
  };
}

export interface UploadResponse {
  sessionId: string;
  fileName: string;
  rowCount: number;
  columnCount: number;
}

export interface ReportResponse {
  insights: string[];
  reportMarkdown: string;
  generatedAt: string;
  source?: 'gpt' | 'fallback';
  gptError?: string;
}

export type AnalysisStep = 'idle' | 'uploading' | 'analyzing' | 'reporting' | 'done' | 'error';
