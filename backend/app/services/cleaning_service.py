import pandas as pd
import numpy as np
from datetime import datetime
from typing import Dict, Any, Tuple
from app.services.quality_service import evaluate_data_quality

def apply_cleaning_action(
    df: pd.DataFrame, 
    action_type: str, 
    params: Dict[str, Any] = None
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    params = params or {}
    df_initial = df.copy()
    rows_initial = len(df_initial)
    cols_initial = len(df_initial.columns)
    score_initial = evaluate_data_quality(df_initial)["overall_score"]
    
    action_description = ""
    rows_affected = 0
    
    if action_type == "remove_duplicates":
        df_cleaned = df_initial.drop_duplicates().reset_index(drop=True)
        rows_affected = rows_initial - len(df_cleaned)
        action_description = f"Removed {rows_affected} duplicate records across all columns."
        
    elif action_type == "trim_whitespace":
        target_col = params.get("column")
        df_cleaned = df_initial.copy()
        if target_col and target_col in df_cleaned.columns:
            if pd.api.types.is_string_dtype(df_cleaned[target_col]) or df_cleaned[target_col].dtype == object:
                before = df_cleaned[target_col].astype(str)
                df_cleaned[target_col] = before.str.strip()
                rows_affected = int((before != df_cleaned[target_col]).sum())
                action_description = f"Trimmed whitespace on column '{target_col}', updating {rows_affected} cells."
        else:
            # Trim all string columns
            for col in df_cleaned.select_dtypes(include=["object", "string"]).columns:
                before = df_cleaned[col].astype(str)
                df_cleaned[col] = before.str.strip()
                diff_count = int((before != df_cleaned[col]).sum())
                rows_affected += diff_count
            action_description = f"Trimmed whitespace across all text columns ({rows_affected} cells modified)."
            
    elif action_type == "impute_nulls":
        target_col = params.get("column")
        method = params.get("method", "auto") # auto, mean, median, mode, zero, drop
        df_cleaned = df_initial.copy()
        
        if target_col and target_col in df_cleaned.columns:
            cols_to_impute = [target_col]
        else:
            cols_to_impute = [c for c in df_cleaned.columns if df_cleaned[c].isnull().sum() > 0]
            
        for c in cols_to_impute:
            nulls = int(df_cleaned[c].isnull().sum())
            if nulls == 0:
                continue
            rows_affected += nulls
            if pd.api.types.is_numeric_dtype(df_cleaned[c]):
                if method == "mean":
                    val = df_cleaned[c].mean()
                elif method == "zero":
                    val = 0
                else: # median / auto
                    val = df_cleaned[c].median()
                df_cleaned[c] = df_cleaned[c].fillna(round(float(val), 2))
            else:
                mode_val = df_cleaned[c].mode()
                val = mode_val[0] if len(mode_val) > 0 else "Unknown"
                df_cleaned[c] = df_cleaned[c].fillna(val)
                
        action_description = f"Imputed missing values for {len(cols_to_impute)} column(s) ({rows_affected} missing values populated)."
        
    elif action_type == "cap_outliers":
        target_col = params.get("column")
        df_cleaned = df_initial.copy()
        cols = [target_col] if target_col and target_col in df_cleaned.columns else df_cleaned.select_dtypes(include=[np.number]).columns
        
        for c in cols:
            valid = df_cleaned[c].dropna()
            if len(valid) > 10:
                q1 = valid.quantile(0.25)
                q3 = valid.quantile(0.75)
                iqr = q3 - q1
                lower = q1 - 1.5 * iqr
                upper = q3 + 1.5 * iqr
                outliers = ((df_cleaned[c] < lower) | (df_cleaned[c] > upper)).sum()
                rows_affected += int(outliers)
                df_cleaned[c] = df_cleaned[c].clip(lower=round(float(lower), 2), upper=round(float(upper), 2))
                
        action_description = f"Capped extreme outliers using 1.5x IQR boundaries across {len(cols)} numerical column(s)."
    else:
        df_cleaned = df_initial
        action_description = f"Unknown action '{action_type}' ignored."
        
    score_after = evaluate_data_quality(df_cleaned)["overall_score"]
    
    audit_entry = {
        "action_id": f"act_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
        "timestamp": datetime.now().isoformat(),
        "action_type": action_type,
        "description": action_description,
        "rows_affected": rows_affected,
        "metrics_diff": {
            "rows_before": rows_initial,
            "rows_after": len(df_cleaned),
            "score_before": score_initial,
            "score_after": score_after,
            "score_delta": round(score_after - score_initial, 1)
        }
    }
    
    return df_cleaned, audit_entry
