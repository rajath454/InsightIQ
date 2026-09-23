# InsightIQ — AI-Powered Business Intelligence Copilot

> **Upload your data. Ask questions. Discover insights.**  
> *AI reasons over computed data and verified analytical results, not hallucinations.*

---

## Overview

**InsightIQ** is an enterprise-grade Business Intelligence Copilot built for modern data-driven decision making. It bridges the gap between raw datasets (CSV/Excel) and executive business intelligence by orchestrating automated data profiling, data quality auditing, safe interactive transformations, automated KPI derivation, interactive Plotly visualizations, and natural-language Text-to-SQL exploration.

---

## Core Engineering Principles

1. **Analytical Integrity:** The AI never guesses figures or fabricates insights. Every metric presented is backed by an auditable calculation or sandboxed SQL query.
2. **Defensive SQL Sandboxing:** Generated queries pass through strict Abstract Syntax Tree (AST) validation using `sqlglot` to reject mutation statements (`DROP`, `DELETE`, `UPDATE`, `INSERT`, `ALTER`), enforcing read-only execution with strict statement timeouts.
3. **Transparent Data Cleaning:** No silent dataset modifications. Every cleaning action (deduplication, imputation, whitespace trimming) generates an immutable audit log and allows previewing changes before application.
4. **Separation of Concerns:**
   - **FACT:** Verifiable computation outputs.
   - **CALCULATION:** Mathematical formula and source columns.
   - **INTERPRETATION:** Business context and diagnostic analysis.
   - **RECOMMENDATION:** Data-driven strategic next steps.

---

## System Architecture

```
insightiq/
├── backend/          # FastAPI async REST API & Python Analytics Core
│   ├── app/
│   │   ├── api/      # Versioned REST endpoints (Auth, Datasets, Quality, SQL, Copilot)
│   │   ├── core/     # Configuration, Security, and Database engine
│   │   ├── models/   # SQLAlchemy ORM models
│   │   ├── schemas/  # Pydantic v2 validation contracts
│   │   └── services/ # Profiling, Quality, Cleaning, SQL Guard, Copilot
│   ├── alembic/      # Database migrations
│   └── tests/        # Pytest test suites
├── frontend/         # React 19 + TypeScript + Vite + Tailwind CSS
│   └── src/
│       ├── components/ # Modular UI components (Dashboard, Profiler, Copilot Chat)
│       ├── contexts/   # React Contexts (Auth, Active Dataset)
│       └── services/   # Axios API client
├── sample_data/      # 5 realistic synthetic datasets for testing
├── docs/             # Technical specifications & architecture diagrams
└── docker/           # Docker Compose deployment setup
```

---

## Quickstart Guide

### Prerequisites
- Python 3.12+ (or 3.14)
- Node.js 20+ & npm
- PostgreSQL 16+ (Postgres.app or Docker)

### 1. Backend Setup
```bash
# Navigate to backend and activate virtual environment
cd backend
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp ../.env.example ../.env
```

### 2. Frontend Setup
```bash
# Navigate to frontend and install packages
cd frontend
npm install

# Start Vite development server
npm run dev
```

---

## Sample Datasets Included
Pre-generated synthetic datasets ready for testing in `sample_data/`:
1. `ecommerce_sales.csv` (1,515 rows — Orders, Revenue, Profit, Category, Region)
2. `customer_transactions.csv` (2,000 rows — RFM Customer Segmentation)
3. `retail_inventory.csv` (800 rows — Stock levels, Reorder thresholds)
4. `food_delivery.csv` (1,200 rows — Delivery times, Cuisines, Driver tips)
5. `banking_transactions.csv` (1,500 rows — High-value anomaly detection)
