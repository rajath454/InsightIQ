"""
Phase 1 Environment & Sanity Verification Test Suite
"""
import os
import pandas as pd
import pytest

def test_critical_dependencies_import():
    import fastapi
    import uvicorn
    import pydantic
    import sqlalchemy
    import asyncpg
    import psycopg2
    import pandas
    import numpy
    import sklearn
    import scipy
    import sqlglot
    import jose
    import passlib
    
    assert fastapi.__version__ is not None
    assert pydantic.__version__ is not None
    assert pandas.__version__ is not None
    assert sqlglot.__version__ is not None

def test_sample_datasets_generated():
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../sample_data"))
    datasets = [
        "ecommerce_sales.csv",
        "customer_transactions.csv",
        "retail_inventory.csv",
        "food_delivery.csv",
        "banking_transactions.csv"
    ]
    
    for ds in datasets:
        path = os.path.join(root_dir, ds)
        assert os.path.exists(path), f"Dataset {ds} does not exist at {path}"
        assert os.path.getsize(path) > 1000, f"Dataset {ds} is too small / empty"
        
        # Test Pandas reading
        df = pd.read_csv(path)
        assert len(df) > 500, f"Dataset {ds} has fewer rows than expected: {len(df)}"
        assert len(df.columns) >= 7, f"Dataset {ds} has insufficient columns: {len(df.columns)}"

def test_env_example_exists():
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../"))
    env_file = os.path.join(root_dir, ".env.example")
    assert os.path.exists(env_file)
    with open(env_file, "r") as f:
        content = f.read()
    assert "DATABASE_URL" in content
    assert "SECRET_KEY" in content
    assert "LLM_PROVIDER" in content
