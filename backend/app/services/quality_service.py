import pandas as pd
import numpy as np
from typing import Dict, Any, List

def evaluate_data_quality(df: pd.DataFrame) -> Dict[str, Any]:
    row_count = len(df)
    if row_count == 0:
        return {
            "overall_score": 100.0,
            "dimensions": {
                "completeness": 100.0,
                "uniqueness": 100.0,
                "validity": 100.0,
                "consistency": 100.0
            },
            "issues": []
        }
    
    issues: List[Dict[str, Any]] = []
    
    # 1. Uniqueness check
    duplicate_count = int(df.duplicated().sum())
    uniqueness_penalty = min(100.0, (duplicate_count / row_count) * 200.0)
    uniqueness_score = round(max(0.0, 100.0 - uniqueness_penalty), 1)
    
    if duplicate_count > 0:
        issues.append({
            "id": "uniqueness_duplicates",
            "dimension": "Uniqueness",
            "severity": "HIGH" if duplicate_count > 10 else "MEDIUM",
            "title": f"{duplicate_count} Duplicate Rows Detected",
            "description": f"Found {duplicate_count} identical rows ({round((duplicate_count/row_count)*100, 1)}% of dataset) that will skew aggregations.",
            "column": "All Columns",
            "action_key": "remove_duplicates",
            "action_label": "Deduplicate Dataset"
        })
        
    # 2. Completeness check
    total_cells = row_count * len(df.columns)
    total_nulls = int(df.isnull().sum().sum())
    null_ratio = total_nulls / total_cells if total_cells > 0 else 0
    completeness_score = round(max(0.0, (1.0 - (null_ratio * 3.0)) * 100.0), 1)
    
    for col in df.columns:
        col_nulls = int(df[col].isnull().sum())
        if col_nulls > 0:
            col_null_pct = round((col_nulls / row_count) * 100, 1)
            issues.append({
                "id": f"completeness_{col}",
                "dimension": "Completeness",
                "severity": "HIGH" if col_null_pct > 20 else "MEDIUM",
                "title": f"Missing Values in '{col}'",
                "description": f"{col_nulls} records ({col_null_pct}%) contain empty/null values.",
                "column": col,
                "action_key": "impute_nulls",
                "action_label": f"Impute '{col}'"
            })

    # 3. Consistency check (whitespace & mixed casing)
    consistency_penalty = 0.0
    for col in df.columns:
        if df[col].dtype == object or pd.api.types.is_string_dtype(df[col]):
            str_series = df[col].dropna().astype(str)
            # Whitespace test
            has_whitespace = str_series.apply(lambda x: x != x.strip()).sum()
            if has_whitespace > 0:
                consistency_penalty += 5.0
                issues.append({
                    "id": f"consistency_whitespace_{col}",
                    "dimension": "Consistency",
                    "severity": "LOW",
                    "title": f"Leading/Trailing Whitespace in '{col}'",
                    "description": f"{has_whitespace} entries contain inconsistent surrounding whitespace.",
                    "column": col,
                    "action_key": "trim_whitespace",
                    "action_label": f"Trim Whitespace in '{col}'"
                })

    consistency_score = round(max(0.0, 100.0 - min(40.0, consistency_penalty)), 1)

    # 4. Validity check (extreme outliers in numeric columns via IQR)
    validity_penalty = 0.0
    for col in df.select_dtypes(include=[np.number]).columns:
        clean_num = df[col].dropna()
        if len(clean_num) > 10:
            q1 = clean_num.quantile(0.25)
            q3 = clean_num.quantile(0.75)
            iqr = q3 - q1
            if iqr > 0:
                outliers = ((clean_num < (q1 - 3 * iqr)) | (clean_num > (q3 + 3 * iqr))).sum()
                if outliers > 0:
                    validity_penalty += min(15.0, (outliers / row_count) * 50.0)
                    issues.append({
                        "id": f"validity_outlier_{col}",
                        "dimension": "Validity",
                        "severity": "MEDIUM",
                        "title": f"Extreme Statistical Outliers in '{col}'",
                        "description": f"Detected {outliers} values deviating beyond 3x IQR.",
                        "column": col,
                        "action_key": "cap_outliers",
                        "action_label": f"Cap Outliers in '{col}'"
                    })

    validity_score = round(max(0.0, 100.0 - min(40.0, validity_penalty)), 1)
    
    # Weighted Overall Score
    overall_score = round(
        (completeness_score * 0.35) + 
        (uniqueness_score * 0.30) + 
        (validity_score * 0.20) + 
        (consistency_score * 0.15), 
        1
    )
    
    return {
        "overall_score": overall_score,
        "dimensions": {
            "completeness": completeness_score,
            "uniqueness": uniqueness_score,
            "validity": validity_score,
            "consistency": consistency_score
        },
        "issues": issues,
        "summary": {
            "total_issues": len(issues),
            "high_severity": sum(1 for i in issues if i["severity"] == "HIGH"),
            "medium_severity": sum(1 for i in issues if i["severity"] == "MEDIUM"),
            "low_severity": sum(1 for i in issues if i["severity"] == "LOW")
        }
    }
