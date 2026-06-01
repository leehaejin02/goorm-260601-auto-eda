"""Pandas-based EDA engine following SRK Mercedes notebook flow."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from chart_generator import build_charts

TARGET_CANDIDATES = ["y", "target", "label", "outcome"]
MAX_NUMERIC_STATS = 30
MAX_CATEGORICAL_STATS = 20
MAX_OUTLIER_DETAILS = 20
TARGET_OUTLIER_LIMIT = 180


def detect_target_column(df: pd.DataFrame) -> str | None:
    for name in TARGET_CANDIDATES:
        if name in df.columns:
            return name

    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    float_cols = [c for c in numeric_cols if df[c].dtype == np.float64 or df[c].dtype == float]

    if len(float_cols) == 1:
        return float_cols[0]

    if numeric_cols:
        variances = df[numeric_cols].var(numeric_only=True)
        if not variances.empty:
            return str(variances.idxmax())

    return None


def summarize_dtypes(df: pd.DataFrame) -> dict:
    counts = {"int64": 0, "float64": 0, "object": 0, "other": 0}
    for dtype in df.dtypes:
        key = str(dtype)
        if key.startswith("int"):
            counts["int64"] += 1
        elif key.startswith("float"):
            counts["float64"] += 1
        elif key in ("object", "string", "category") or key.startswith("str"):
            counts["object"] += 1
        else:
            counts["other"] += 1
    return counts


def analyze_missing(df: pd.DataFrame) -> tuple[list[dict], int]:
    missing = []
    total_cells = 0
    for col in df.columns:
        count = int(df[col].isnull().sum())
        if count > 0:
            rate = round(count / len(df) * 100, 2)
            missing.append({"column": col, "count": count, "rate": rate})
            total_cells += count
    missing.sort(key=lambda x: x["count"], reverse=True)
    return missing, total_cells


def analyze_outliers(df: pd.DataFrame) -> list[dict]:
    outliers = []
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()

    for col in numeric_cols:
        series = df[col].dropna()
        if series.empty:
            continue

        q1 = series.quantile(0.25)
        q3 = series.quantile(0.75)
        iqr = q3 - q1
        lower = float(q1 - 1.5 * iqr)
        upper = float(q3 + 1.5 * iqr)
        mask = (series < lower) | (series > upper)
        count = int(mask.sum())

        if count > 0:
            outliers.append(
                {
                    "column": col,
                    "count": count,
                    "rate": round(count / len(df) * 100, 2),
                    "lowerBound": round(lower, 4),
                    "upperBound": round(upper, 4),
                }
            )

    outliers.sort(key=lambda x: x["count"], reverse=True)
    return outliers[:MAX_OUTLIER_DETAILS]


def analyze_numeric(df: pd.DataFrame, target: str | None) -> list[dict]:
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if target and target in numeric_cols:
        numeric_cols.remove(target)

    numeric_cols = numeric_cols[:MAX_NUMERIC_STATS]
    stats = []

    for col in numeric_cols:
        series = df[col].dropna()
        if series.empty:
            continue

        stats.append(
            {
                "column": col,
                "count": int(series.count()),
                "mean": round(float(series.mean()), 4),
                "std": round(float(series.std()), 4),
                "min": round(float(series.min()), 4),
                "q25": round(float(series.quantile(0.25)), 4),
                "median": round(float(series.median()), 4),
                "q75": round(float(series.quantile(0.75)), 4),
                "max": round(float(series.max()), 4),
                "skewness": round(float(series.skew()), 4),
            }
        )

    return stats


def _is_categorical_dtype(dtype) -> bool:
    key = str(dtype)
    return key in ("object", "string", "category") or key.startswith("str")


def analyze_categorical(df: pd.DataFrame) -> tuple[list[dict], list[str]]:
    cat_cols = [col for col in df.columns if _is_categorical_dtype(df[col].dtype)]
    cat_cols = cat_cols[:MAX_CATEGORICAL_STATS]
    high_cardinality = []
    stats = []

    for col in cat_cols:
        series = df[col].astype(str)
        unique_count = int(series.nunique())
        high = unique_count > 50
        if high:
            high_cardinality.append(col)

        value_counts = series.value_counts().head(10)
        top_values = []
        for value, count in value_counts.items():
            top_values.append(
                {
                    "value": str(value),
                    "count": int(count),
                    "rate": round(int(count) / len(df) * 100, 2),
                }
            )

        stats.append(
            {
                "column": col,
                "uniqueCount": unique_count,
                "highCardinality": high,
                "topValues": top_values,
            }
        )

    return stats, high_cardinality


def analyze_target(df: pd.DataFrame, target: str | None) -> dict | None:
    if not target or target not in df.columns:
        return None

    series = df[target].dropna()
    if series.empty:
        return None

    outlier_threshold = TARGET_OUTLIER_LIMIT
    outlier_count = int((series > outlier_threshold).sum())
    sorted_values = sorted([float(v) for v in series.tolist()])

    return {
        "column": target,
        "mean": round(float(series.mean()), 4),
        "std": round(float(series.std()), 4),
        "min": round(float(series.min()), 4),
        "max": round(float(series.max()), 4),
        "outlierCount": outlier_count,
        "outlierThreshold": outlier_threshold,
        "sortedValues": sorted_values,
    }


def compute_ml_hints(df: pd.DataFrame, high_cardinality: list[str], target: str | None) -> dict:
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    binary_count = 0
    total_numeric = 0

    for col in numeric_cols:
        if col == target:
            continue
        unique = df[col].dropna().unique()
        total_numeric += 1
        if len(unique) <= 2 and set(unique).issubset({0, 1, 0.0, 1.0}):
            binary_count += 1

    binary_ratio = round(binary_count / total_numeric, 4) if total_numeric else 0.0

    if binary_ratio > 0.8:
        strategy = "High-dimensional binary features detected. Consider tree-based models (XGBoost, Random Forest) with regularization to avoid overfitting."
    elif target:
        strategy = "Mixed categorical and numeric features. Encode categoricals (label/target encoding) and use gradient boosting regression."
    else:
        strategy = "No clear target detected. Perform unsupervised clustering or define a target column before modeling."

    return {
        "highCardinalityCols": high_cardinality,
        "binaryFeatureRatio": binary_ratio,
        "suggestedStrategy": strategy,
    }


def run_eda(csv_path: str) -> dict:
    df = pd.read_csv(csv_path)
    target = detect_target_column(df)

    preview_df = df.head(5)
    preview_cols = list(preview_df.columns[:12])
    preview = preview_df[preview_cols].replace({np.nan: None}).to_dict(orient="records")
    missing, total_missing = analyze_missing(df)
    categorical, high_cardinality = analyze_categorical(df)

    result = {
        "overview": {
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "dtypes": summarize_dtypes(df),
            "preview": preview,
            "targetColumn": target,
            "columnNames": df.columns.tolist(),
        },
        "quality": {
            "missing": missing,
            "totalMissingCells": total_missing,
            "duplicateRows": int(df.duplicated().sum()),
            "outliers": analyze_outliers(df),
        },
        "statistics": {
            "numeric": analyze_numeric(df, target),
            "categorical": categorical,
            "target": analyze_target(df, target),
        },
        "charts": build_charts(df, target),
        "mlHints": compute_ml_hints(df, high_cardinality, target),
    }

    return result


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "CSV path required"}))
        sys.exit(1)

    csv_path = sys.argv[1]
    if not Path(csv_path).exists():
        print(json.dumps({"error": f"File not found: {csv_path}"}))
        sys.exit(1)

    try:
        result = run_eda(csv_path)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
