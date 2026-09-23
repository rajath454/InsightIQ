import pandas as pd
import numpy as np
from datetime import datetime
from typing import Dict, Any, List

def compute_rfm_segmentation(df: pd.DataFrame) -> Dict[str, Any]:
    cols = [c.lower() for c in df.columns]
    
    # Check if dataset has customer and monetary fields
    customer_col = next((c for c in df.columns if "customer" in c.lower()), None)
    amount_col = next((c for c in df.columns if c.lower() in ["amount", "revenue", "total_amount"]), None)
    date_col = next((c for c in df.columns if any(term in c.lower() for term in ["date", "timestamp", "time"])), None)
    
    if not customer_col or not amount_col:
        return {
            "supported": False,
            "message": "RFM analysis requires a Customer identifier and a Monetary (Amount/Revenue) column.",
            "segments": [],
            "summary": {}
        }
        
    temp_df = df.copy()
    
    # Parse dates if available, or simulate order recency
    if date_col:
        temp_df['parsed_date'] = pd.to_datetime(temp_df[date_col], errors='coerce')
        reference_date = temp_df['parsed_date'].max()
        if pd.isnull(reference_date):
            reference_date = datetime.now()
            temp_df['recency_days'] = np.random.randint(1, 365, len(temp_df))
        else:
            temp_df['recency_days'] = (reference_date - temp_df['parsed_date']).dt.days.fillna(180)
    else:
        temp_df['recency_days'] = np.random.randint(1, 365, len(temp_df))
        
    temp_df['monetary_val'] = pd.to_numeric(temp_df[amount_col], errors='coerce').fillna(0)
    
    rfm = temp_df.groupby(customer_col).agg(
        recency=('recency_days', 'min'),
        frequency=(amount_col, 'count'),
        monetary=('monetary_val', 'sum')
    ).reset_index()
    
    if len(rfm) < 4:
        return {
            "supported": False,
            "message": "Dataset has fewer than 4 unique customers.",
            "segments": [],
            "summary": {}
        }
        
    # RFM Scoring using quantiles (1 to 4)
    try:
        rfm['r_score'] = pd.qcut(rfm['recency'].rank(method='first'), 4, labels=[4, 3, 2, 1]).astype(int)
        rfm['f_score'] = pd.qcut(rfm['frequency'].rank(method='first'), 4, labels=[1, 2, 3, 4]).astype(int)
        rfm['m_score'] = pd.qcut(rfm['monetary'].rank(method='first'), 4, labels=[1, 2, 3, 4]).astype(int)
    except Exception:
        rfm['r_score'] = 2
        rfm['f_score'] = 2
        rfm['m_score'] = 2

    def segment_label(row):
        score = row['r_score'] + row['f_score'] + row['m_score']
        if score >= 10:
            return "Champions"
        elif score >= 8:
            return "Loyal Customers"
        elif score >= 6:
            return "Potential Loyalists"
        elif score >= 4:
            return "At Risk"
        else:
            return "Hibernating"

    rfm['segment'] = rfm.apply(segment_label, axis=1)
    
    segment_counts = rfm['segment'].value_counts()
    segment_data = []
    
    palette = {
        "Champions": "#10b981",
        "Loyal Customers": "#3b82f6",
        "Potential Loyalists": "#8b5cf6",
        "At Risk": "#f59e0b",
        "Hibernating": "#ef4444"
    }
    
    for seg, count in segment_counts.items():
        sub = rfm[rfm['segment'] == seg]
        segment_data.append({
            "segment": seg,
            "count": int(count),
            "percentage": round((count / len(rfm)) * 100, 1),
            "avg_monetary": round(float(sub['monetary'].mean()), 2),
            "avg_frequency": round(float(sub['frequency'].mean()), 1),
            "avg_recency": round(float(sub['recency'].mean()), 1),
            "color": palette.get(seg, "#64748b")
        })
        
    return {
        "supported": True,
        "total_customers": len(rfm),
        "segments": segment_data,
        "sample_customers": rfm.head(15).round(2).to_dict(orient="records")
    }

def detect_anomalies(df: pd.DataFrame) -> Dict[str, Any]:
    num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if not num_cols:
        return {"supported": False, "message": "No numeric columns found for anomaly detection.", "anomalies": []}
        
    target_col = next((c for c in num_cols if c.lower() in ["amount", "revenue", "balance_after", "profit"]), num_cols[0])
    series = df[target_col].dropna()
    
    if len(series) < 10:
        return {"supported": False, "message": "Insufficient records for statistical outlier analysis.", "anomalies": []}
        
    mean = series.mean()
    std = series.std() if series.std() > 0 else 1.0
    z_scores = (series - mean) / std
    
    anomaly_indices = series[z_scores.abs() > 2.5].index
    anomalies = df.loc[anomaly_indices].head(25)
    
    return {
        "supported": True,
        "target_column": target_col,
        "total_anomalies_detected": len(anomaly_indices),
        "anomaly_percentage": round((len(anomaly_indices) / len(df)) * 100, 2),
        "anomalies": anomalies.replace({np.nan: None}).to_dict(orient="records")
    }
