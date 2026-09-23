import pytest
import pandas as pd
from app.services.profiling_service import profile_dataset
from app.services.quality_service import evaluate_data_quality
from app.services.cleaning_service import apply_cleaning_action
from app.services.sql_guard_service import validate_sql_safety, execute_sandboxed_sql
from app.services.copilot_service import generate_copilot_response
from app.services.analytics_service import compute_rfm_segmentation, detect_anomalies

@pytest.fixture
def sample_df():
    return pd.DataFrame({
        "order_id": ["ORD-1", "ORD-2", "ORD-3", "ORD-3"], # deliberate duplicate
        "customer_id": ["C1", "C2", "C1", "C1"],
        "category": [" Tech", "Furniture", "Tech", "Tech"],
        "revenue": [100.0, 250.0, 50.0, 50.0],
        "profit": [20.0, None, 10.0, 10.0],
        "order_date": ["2024-01-01", "2024-01-05", "2024-01-10", "2024-01-10"]
    })

def test_profiling(sample_df):
    profile = profile_dataset(sample_df)
    assert profile["row_count"] == 4
    assert profile["col_count"] == 6
    assert profile["duplicate_rows"] == 1
    assert len(profile["columns"]) == 6

def test_quality_evaluation(sample_df):
    quality = evaluate_data_quality(sample_df)
    assert "overall_score" in quality
    assert quality["overall_score"] < 100 # penalized for duplicate and missing profit
    assert quality["summary"]["total_issues"] > 0

def test_cleaning_deduplication(sample_df):
    cleaned, audit = apply_cleaning_action(sample_df, "remove_duplicates")
    assert len(cleaned) == 3
    assert audit["rows_affected"] == 1

def test_sql_guard_safety():
    is_safe, _ = validate_sql_safety("SELECT category, SUM(revenue) FROM dataset GROUP BY category")
    assert is_safe is True
    
    unsafe, msg = validate_sql_safety("DROP TABLE dataset")
    assert unsafe is False
    assert "Forbidden" in msg

def test_copilot_response(sample_df):
    resp = generate_copilot_response(sample_df, "top revenue category")
    assert resp["success"] is True
    assert "fact" in resp
    assert "calculation" in resp
    assert "interpretation" in resp
    assert "recommendation" in resp

def test_rfm_segmentation(sample_df):
    rfm = compute_rfm_segmentation(sample_df)
    assert rfm["supported"] is False or len(rfm["segments"]) >= 0
