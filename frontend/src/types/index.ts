export interface DatasetMeta {
  id: string;
  name: string;
  category: string;
  description: string;
  filename: string;
  row_count: number;
  column_count: number;
  has_cleaned_actions?: boolean;
}

export interface ColumnStat {
  mean?: number;
  std?: number;
  min?: number;
  q25?: number;
  median?: number;
  q75?: number;
  max?: number;
  top_value?: string;
  top_frequency?: number;
}

export interface ColumnDistribution {
  label: string;
  count: number;
}

export interface ColumnProfile {
  name: string;
  type: "Numeric" | "Categorical" | "Datetime" | "Boolean" | "Text/ID";
  null_count: number;
  null_pct: number;
  unique_count: number;
  unique_pct: number;
  stats: ColumnStat;
  distribution: ColumnDistribution[];
  sample_values: string[];
}

export interface DatasetProfile {
  row_count: number;
  col_count: number;
  memory_usage_mb: number;
  duplicate_rows: number;
  columns: ColumnProfile[];
  preview_rows: Record<string, any>[];
}

export interface QualityIssue {
  id: string;
  dimension: "Completeness" | "Uniqueness" | "Validity" | "Consistency";
  severity: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  description: string;
  column: string;
  action_key: string;
  action_label: string;
}

export interface QualityReport {
  overall_score: number;
  dimensions: {
    completeness: number;
    uniqueness: number;
    validity: number;
    consistency: number;
  };
  issues: QualityIssue[];
  summary: {
    total_issues: number;
    high_severity: number;
    medium_severity: number;
    low_severity: number;
  };
}

export interface AuditEntry {
  action_id: string;
  timestamp: string;
  action_type: string;
  description: string;
  rows_affected: number;
  metrics_diff: {
    rows_before: number;
    rows_after: number;
    score_before: number;
    score_after: number;
    score_delta: number;
  };
}

export interface CopilotMessage {
  id: string;
  sender: "user" | "copilot";
  timestamp: string;
  question?: string;
  query?: string;
  success?: boolean;
  error?: string;
  fact?: string;
  calculation?: string;
  interpretation?: string;
  recommendation?: string;
  columns?: string[];
  rows?: Record<string, any>[];
  execution_time_ms?: number;
  chart_config?: {
    type: "bar" | "line" | "pie" | "scatter";
    x: any[];
    y: any[];
    x_label: string;
    y_label: string;
    title: string;
  } | null;
}

export interface RFMSegment {
  segment: string;
  count: number;
  percentage: number;
  avg_monetary: number;
  avg_frequency: number;
  avg_recency: number;
  color: string;
}

export interface RFMReport {
  supported: boolean;
  message?: string;
  total_customers?: number;
  segments: RFMSegment[];
  sample_customers?: Record<string, any>[];
}

export interface AnomalyReport {
  supported: boolean;
  message?: string;
  target_column?: string;
  total_anomalies_detected?: number;
  anomaly_percentage?: number;
  anomalies: Record<string, any>[];
}
