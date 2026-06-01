"""Chart data generation for frontend Recharts rendering."""

from __future__ import annotations

import numpy as np
import pandas as pd

MAX_HISTOGRAM_COLS = 6
MAX_CORRELATION_COLS = 15
MAX_CATEGORICAL_BARS = 5
HISTOGRAM_BINS = 20


def _is_categorical_dtype(dtype) -> bool:
    key = str(dtype)
    return key in ("object", "string", "category") or key.startswith("str")


def _safe_numeric_columns(df: pd.DataFrame, target: str | None, limit: int) -> list[str]:
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if target and target in numeric_cols:
        numeric_cols.remove(target)
        numeric_cols = [target] + numeric_cols

    if len(numeric_cols) <= limit:
        return numeric_cols

    variances = df[numeric_cols].var(numeric_only=True).sort_values(ascending=False)
    selected = variances.head(limit).index.tolist()
    if target and target not in selected:
        selected = [target] + [c for c in selected if c != target][: limit - 1]
    return selected


def build_histograms(df: pd.DataFrame, target: str | None) -> list[dict]:
    cols = _safe_numeric_columns(df, target, MAX_HISTOGRAM_COLS)
    histograms = []

    for col in cols:
        series = df[col].dropna()
        if series.empty:
            continue

        counts, bin_edges = np.histogram(series, bins=HISTOGRAM_BINS)
        bins = []
        for i, count in enumerate(counts):
            label = f"{bin_edges[i]:.2g}-{bin_edges[i + 1]:.2g}"
            bins.append({"label": label, "count": int(count)})

        histograms.append({"column": col, "bins": bins})

    return histograms


def build_correlation(df: pd.DataFrame, target: str | None) -> dict | None:
    cols = _safe_numeric_columns(df, target, MAX_CORRELATION_COLS)
    if len(cols) < 2:
        return None

    corr = df[cols].corr(numeric_only=True).fillna(0)
    return {
        "columns": cols,
        "matrix": corr.values.round(4).tolist(),
    }


def build_boxplots(df: pd.DataFrame, target: str | None) -> list[dict]:
    cols = _safe_numeric_columns(df, target, MAX_HISTOGRAM_COLS)
    boxplots = []

    for col in cols:
        series = df[col].dropna()
        if series.empty:
            continue

        q1 = float(series.quantile(0.25))
        q3 = float(series.quantile(0.75))
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        outliers = series[(series < lower) | (series > upper)]

        boxplots.append(
            {
                "column": col,
                "min": float(series.min()),
                "q1": q1,
                "median": float(series.median()),
                "q3": q3,
                "max": float(series.max()),
                "outlierCount": int(len(outliers)),
            }
        )

    return boxplots


def build_categorical_bars(df: pd.DataFrame, target: str | None) -> list[dict]:
    if not target or target not in df.columns:
        return []

    cat_cols = [col for col in df.columns if _is_categorical_dtype(df[col].dtype)]
    cat_cols = cat_cols[:MAX_CATEGORICAL_BARS]
    bars = []

    for col in cat_cols:
        grouped = (
            df.groupby(col, dropna=False)[target]
            .agg(["mean", "count"])
            .reset_index()
            .sort_values("count", ascending=False)
            .head(10)
        )

        categories = []
        for _, row in grouped.iterrows():
            categories.append(
                {
                    "label": str(row[col]),
                    "targetMean": round(float(row["mean"]), 4),
                    "count": int(row["count"]),
                }
            )

        bars.append({"column": col, "categories": categories})

    return bars


def build_charts(df: pd.DataFrame, target: str | None) -> dict:
    return {
        "histograms": build_histograms(df, target),
        "correlation": build_correlation(df, target),
        "boxplots": build_boxplots(df, target),
        "categoricalBars": build_categorical_bars(df, target),
    }
