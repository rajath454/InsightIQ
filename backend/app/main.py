import os
import io
import re
import logging
import pandas as pd
from typing import Dict, Any, Optional
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.core.config import settings
from app.core import database
from app.services.profiling_service import profile_dataset
from app.services.quality_service import evaluate_data_quality
from app.services.cleaning_service import apply_cleaning_action
from app.services.sql_guard_service import execute_sandboxed_sql
from app.services.copilot_service import generate_copilot_response, is_llm_active
from app.services.analytics_service import compute_rfm_segmentation, detect_anomalies

logger = logging.getLogger(__name__)

app = FastAPI(
    title="InsightIQ API",
    description="Enterprise-grade AI-Powered Business Intelligence & Analytical Copilot Core",
    version="1.0.0"
)

# CORS Configuration
_cors_origins = settings.cors_origins_list or ["*"]
_allow_credentials = "*" not in _cors_origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory repository of active DataFrames
datasets_store: Dict[str, pd.DataFrame] = {}
datasets_original_store: Dict[str, pd.DataFrame] = {}
cleaning_audit_logs: Dict[str, list] = {}

# Locate sample data directory
SAMPLE_DATA_DIR = os.getenv(
    "SAMPLE_DATA_DIR",
    os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "sample_data"
    )
)
if not os.path.exists(SAMPLE_DATA_DIR):
    possible_dir = os.path.join(os.getcwd(), "sample_data")
    if os.path.exists(possible_dir):
        SAMPLE_DATA_DIR = possible_dir

SAMPLE_METADATA = {
    "ecommerce_sales": {
        "id": "ecommerce_sales",
        "name": "E-Commerce Global Sales",
        "category": "Retail & E-Commerce",
        "description": "1,515 sales orders with revenue, profit, categories, regions, and quality imperfections.",
        "filename": "ecommerce_sales.csv"
    },
    "customer_transactions": {
        "id": "customer_transactions",
        "name": "Customer Transactions & RFM",
        "category": "Customer Analytics",
        "description": "2,000 multi-channel transactions ideal for RFM segmentation and loyalty tier analysis.",
        "filename": "customer_transactions.csv"
    },
    "retail_inventory": {
        "id": "retail_inventory",
        "name": "Retail Inventory & Supply Chain",
        "category": "Operations",
        "description": "800 SKUs tracking stock levels, reorder points, warehouse lead times, and unit costs.",
        "filename": "retail_inventory.csv"
    },
    "food_delivery": {
        "id": "food_delivery",
        "name": "Food Delivery Operations",
        "category": "Logistics & Food",
        "description": "1,200 orders tracking delivery durations, cuisines, customer tips, and ratings.",
        "filename": "food_delivery.csv"
    },
    "banking_transactions": {
        "id": "banking_transactions",
        "name": "Banking & Anomaly Surveillance",
        "category": "Finance",
        "description": "1,500 banking transactions with high-value flags and balance tracking for anomaly detection.",
        "filename": "banking_transactions.csv"
    }
}

def _sanitize_dataset_id(filename: str) -> str:
    stem = os.path.splitext(os.path.basename(filename))[0].lower()
    cleaned = re.sub(r"[^a-z0-9]+", "_", stem).strip("_")
    return cleaned or f"dataset_{len(datasets_store) + 1}"


def load_sample_datasets():
    backend = database.init_db()
    logger.info("InsightIQ storage initialized using '%s' backend.", backend)

    # 1. Restore all persisted datasets (including uploads & cleaned states)
    persisted = database.load_all_datasets()
    for item in persisted:
        d_id = item["id"]
        datasets_store[d_id] = item["current_df"]
        datasets_original_store[d_id] = item["original_df"]
        cleaning_audit_logs[d_id] = item["audit_logs"]
        SAMPLE_METADATA[d_id] = item["meta"]

    # 2. Seed any missing built-in sample datasets into the database
    for dataset_id, meta in list(SAMPLE_METADATA.items()):
        if dataset_id in datasets_store:
            continue
        filepath = os.path.join(SAMPLE_DATA_DIR, meta["filename"])
        if os.path.exists(filepath):
            try:
                df = pd.read_csv(filepath)
                datasets_store[dataset_id] = df.copy()
                datasets_original_store[dataset_id] = df.copy()
                cleaning_audit_logs[dataset_id] = []
                database.save_dataset(
                    dataset_id=dataset_id,
                    meta=meta,
                    current_df=df,
                    original_df=df,
                    audit_logs=[],
                    is_sample=True,
                )
            except Exception as e:
                logger.error("Error loading sample dataset %s: %s", filepath, e)


# Load persisted + sample data on startup
load_sample_datasets()

# Pydantic Schemas for Requests
class CleanActionRequest(BaseModel):
    action_type: str # remove_duplicates, trim_whitespace, impute_nulls, cap_outliers
    column: Optional[str] = None
    method: Optional[str] = "auto"

class SQLQueryRequest(BaseModel):
    query: str
    dataset_id: str = "ecommerce_sales"

class CopilotChatRequest(BaseModel):
    question: str
    dataset_id: str = "ecommerce_sales"
    sql_override: Optional[str] = None

# Endpoints
@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "service": "InsightIQ Analytical API",
        "version": "1.0.0",
        "storage_backend": database.storage_backend,
        "loaded_datasets": list(datasets_store.keys()),
        "llm_provider": settings.LLM_PROVIDER,
        "llm_active": is_llm_active(),
    }

@app.get("/api/v1/datasets")
def list_datasets():
    result = []
    for d_id, df in datasets_store.items():
        meta = SAMPLE_METADATA.get(d_id, {
            "id": d_id,
            "name": d_id.replace("_", " ").title(),
            "category": "Custom Upload",
            "description": "User uploaded dataset.",
            "filename": f"{d_id}.csv"
        })
        result.append({
            **meta,
            "row_count": len(df),
            "column_count": len(df.columns),
            "has_cleaned_actions": len(cleaning_audit_logs.get(d_id, [])) > 0
        })
    return result

@app.get("/api/v1/datasets/{dataset_id}/profile")
def get_dataset_profile(dataset_id: str):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[dataset_id]
    return profile_dataset(df)

@app.get("/api/v1/datasets/{dataset_id}/quality")
def get_dataset_quality(dataset_id: str):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[dataset_id]
    return evaluate_data_quality(df)

@app.get("/api/v1/datasets/{dataset_id}/audit-history")
def get_dataset_audit_history(dataset_id: str):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return cleaning_audit_logs.get(dataset_id, [])


@app.delete("/api/v1/datasets/{dataset_id}")
def remove_dataset(dataset_id: str):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    database.delete_dataset(dataset_id)
    datasets_store.pop(dataset_id, None)
    datasets_original_store.pop(dataset_id, None)
    cleaning_audit_logs.pop(dataset_id, None)
    SAMPLE_METADATA.pop(dataset_id, None)
    return {"success": True, "deleted_id": dataset_id}


@app.post("/api/v1/datasets/{dataset_id}/clean")
def clean_dataset(dataset_id: str, req: CleanActionRequest):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[dataset_id]
    
    cleaned_df, audit_entry = apply_cleaning_action(
        df, 
        action_type=req.action_type, 
        params={"column": req.column, "method": req.method}
    )
    
    datasets_store[dataset_id] = cleaned_df
    history = cleaning_audit_logs.setdefault(dataset_id, [])
    history.append(audit_entry)
    database.update_dataset_state(dataset_id, cleaned_df, history)
    
    return {
        "success": True,
        "audit_entry": audit_entry,
        "audit_history": history,
        "profile": profile_dataset(cleaned_df),
        "quality": evaluate_data_quality(cleaned_df)
    }

@app.post("/api/v1/datasets/{dataset_id}/revert")
def revert_dataset(dataset_id: str):
    if dataset_id not in datasets_original_store:
        raise HTTPException(status_code=404, detail="Original dataset not found")
    original_df = datasets_original_store[dataset_id].copy()
    datasets_store[dataset_id] = original_df
    cleaning_audit_logs[dataset_id] = []
    database.update_dataset_state(dataset_id, original_df, [])
    return {
        "success": True,
        "message": "Dataset reverted to original state.",
        "quality": evaluate_data_quality(original_df)
    }

@app.post("/api/v1/sql/query")
def run_sql(req: SQLQueryRequest):
    if req.dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[req.dataset_id]
    return execute_sandboxed_sql(df, req.query, table_name="dataset")

@app.post("/api/v1/copilot/chat")
def copilot_chat(req: CopilotChatRequest):
    if req.dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[req.dataset_id]
    return generate_copilot_response(df, req.question, sql_override=req.sql_override)

@app.get("/api/v1/analytics/{dataset_id}/rfm")
def get_rfm(dataset_id: str):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[dataset_id]
    return compute_rfm_segmentation(df)

@app.get("/api/v1/analytics/{dataset_id}/anomalies")
def get_anomalies(dataset_id: str):
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = datasets_store[dataset_id]
    return detect_anomalies(df)

@app.post("/api/v1/datasets/upload")
async def upload_dataset(file: UploadFile = File(...)):
    filename = file.filename or "uploaded.csv"
    content = await file.read()

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    dataset_id = _sanitize_dataset_id(filename)
    lower_name = filename.lower()

    try:
        if lower_name.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        elif lower_name.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        else:
            raise HTTPException(status_code=400, detail="Only CSV and Excel files are supported.")

        meta = {
            "id": dataset_id,
            "name": dataset_id.replace("_", " ").title(),
            "category": "User Upload",
            "description": f"Uploaded file: {filename} with {len(df)} rows and {len(df.columns)} columns.",
            "filename": filename,
            "is_sample": False,
        }

        datasets_store[dataset_id] = df.copy()
        datasets_original_store[dataset_id] = df.copy()
        cleaning_audit_logs[dataset_id] = []
        SAMPLE_METADATA[dataset_id] = meta

        database.save_dataset(
            dataset_id=dataset_id,
            meta=meta,
            current_df=df,
            original_df=df,
            audit_logs=[],
            is_sample=False,
        )

        return {
            "success": True,
            "dataset_id": dataset_id,
            "row_count": len(df),
            "col_count": len(df.columns),
            "profile": profile_dataset(df),
            "quality": evaluate_data_quality(df)
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

# Optional: Serve production frontend build if present (Unified fullstack deployment)
FRONTEND_DIST_DIR = os.getenv(
    "FRONTEND_DIST_DIR",
    os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "frontend",
        "dist"
    )
)

if os.path.exists(FRONTEND_DIST_DIR):
    from fastapi.staticfiles import StaticFiles
    from fastapi.responses import FileResponse

    assets_dir = os.path.join(FRONTEND_DIST_DIR, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("docs") or full_path.startswith("openapi.json"):
            raise HTTPException(status_code=404, detail="Not found")
        target_file = os.path.join(FRONTEND_DIST_DIR, full_path)
        if full_path and os.path.isfile(target_file):
            return FileResponse(target_file)
        index_file = os.path.join(FRONTEND_DIST_DIR, "index.html")
        if os.path.isfile(index_file):
            return FileResponse(index_file)
        raise HTTPException(status_code=404, detail="Frontend index not found")

