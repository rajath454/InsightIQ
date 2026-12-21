import pandas as pd
import numpy as np
from typing import Dict, Any, List

def infer_column_type(series: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(series):
        return "Boolean"
    if pd.api.types.is_numeric_dtype(series):
        return "Numeric"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "Datetime"
    
    # Try parsing date if string
    sample_non_null = series.dropna().head(20)
    if len(sample_non_null) > 0:
        try:
            pd.to_datetime(sample_non_null, format="mixed")
            return "Datetime"
        except Exception:
            pass
            
    nunique = series.nunique(dropna=True)
    if nunique <= 20 or (len(series) > 0 and nunique / len(series) < 0.05):
        return "Categorical"
        
    return "Text/ID"

def profile_dataset(df: pd.DataFrame) -> Dict[str, Any]:
    row_count = len(df)
    col_count = len(df.columns)
    memory_usage_mb = round(df.memory_usage(deep=True).sum() / (1024 * 1024), 2)
    duplicate_rows = int(df.duplicated().sum())
    
    columns_profile: List[Dict[str, Any]] = []
    
    for col_name in df.columns:
        series = df[col_name]
        col_type = infer_column_type(series)
        null_count = int(series.isnull().sum())
        null_pct = round((null_count / row_count) * 100, 2) if row_count > 0 else 0
        nunique = int(series.nunique(dropna=True))
        unique_pct = round((nunique / row_count) * 100, 2) if row_count > 0 else 0
        
        stats: Dict[str, Any] = {}
        distribution: List[Dict[str, Any]] = []
        
        if col_type == "Numeric":
            valid_nums = pd.to_numeric(series, errors='coerce').dropna()
            if len(valid_nums) > 0:
                stats = {
                    "mean": round(float(valid_nums.mean()), 2),
                    "std": round(float(valid_nums.std()), 2) if len(valid_nums) > 1 else 0.0,
                    "min": round(float(valid_nums.min()), 2),
                    "q25": round(float(valid_nums.quantile(0.25)), 2),
                    "median": round(float(valid_nums.median()), 2),
                    "q75": round(float(valid_nums.quantile(0.75)), 2),
                    "max": round(float(valid_nums.max()), 2),
                }
                # Create mini-histogram bins (5 bins)
                try:
                    counts, bin_edges = np.histogram(valid_nums, bins=5)
                    for idx, c in enumerate(counts):
                        label = f"{round(bin_edges[idx], 1)} - {round(bin_edges[idx+1], 1)}"
                        distribution.append({"label": label, "count": int(c)})
                except Exception:
                    pass
        elif col_type in ["Categorical", "Text/ID", "Boolean"]:
            val_counts = series.astype(str).value_counts().head(5)
            distribution = [{"label": str(k), "count": int(v)} for k, v in val_counts.items()]
            stats = {
                "top_value": str(val_counts.index[0]) if len(val_counts) > 0 else None,
                "top_frequency": int(val_counts.iloc[0]) if len(val_counts) > 0 else 0
            }
            
        columns_profile.append({
            "name": col_name,
            "type": col_type,
            "null_count": null_count,
            "null_pct": null_pct,
            "unique_count": nunique,
            "unique_pct": unique_pct,
            "stats": stats,
            "distribution": distribution,
            "sample_values": [str(x) for x in series.dropna().head(3).tolist()]
        })
        
    preview_rows = df.head(100).replace({np.nan: None}).to_dict(orient="records")
    
    return {
        "row_count": row_count,
        "col_count": col_count,
        "memory_usage_mb": memory_usage_mb,
        "duplicate_rows": duplicate_rows,
        "columns": columns_profile,
        "preview_rows": preview_rows
    }
