import json
import logging
import re
import httpx
import pandas as pd
from typing import Dict, Any, List, Optional, Tuple
from app.core.config import settings
from app.services.sql_guard_service import execute_sandboxed_sql

logger = logging.getLogger(__name__)


def is_llm_active() -> bool:
    provider = settings.LLM_PROVIDER.lower().strip()
    if provider == "gemini" and settings.GEMINI_API_KEY.strip():
        return True
    if provider == "openai" and settings.OPENAI_API_KEY.strip():
        return True
    return False


def _build_schema_summary(df: pd.DataFrame) -> str:
    lines = []
    for col in df.columns:
        dtype = str(df[col].dtype)
        samples = [str(v) for v in df[col].dropna().unique()[:3]]
        sample_str = ", ".join(samples) if samples else "none"
        lines.append(f"- {col} ({dtype}) | samples: {sample_str}")
    return "\n".join(lines)


def _strip_sql_fences(raw: str) -> str:
    text = raw.strip()
    fenced = re.search(r"```(?:sql)?\s*(.*?)```", text, flags=re.IGNORECASE | re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()
    return text.rstrip(";").strip()


def _call_llm_text(prompt: str, timeout: float = 12.0) -> Optional[str]:
    provider = settings.LLM_PROVIDER.lower().strip()
    try:
        if provider == "gemini" and settings.GEMINI_API_KEY.strip():
            model = settings.LLM_MODEL or "gemini-1.5-flash"
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            resp = httpx.post(
                url,
                params={"key": settings.GEMINI_API_KEY.strip()},
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=timeout,
            )
            resp.raise_for_status()
            data = resp.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]

        if provider == "openai" and settings.OPENAI_API_KEY.strip():
            model = settings.LLM_MODEL if settings.LLM_MODEL.startswith("gpt") else "gpt-4o-mini"
            resp = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY.strip()}"},
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.1,
                },
                timeout=timeout,
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]
    except Exception as exc:
        logger.warning("LLM provider '%s' call failed, falling back cleanly: %s", provider, exc)
    return None


def _synthesize_sql_with_llm(question: str, df: pd.DataFrame, table_name: str = "dataset") -> Optional[str]:
    if not is_llm_active():
        return None
    schema = _build_schema_summary(df)
    prompt = (
        f"You are a SQLite analyst. Write ONE read-only SELECT query against table `{table_name}` "
        f"to answer the user's question. Return ONLY the raw SQL query with no explanation.\n\n"
        f"Schema ({len(df)} rows):\n{schema}\n\n"
        f"Question: {question}"
    )
    raw = _call_llm_text(prompt)
    if not raw:
        return None
    cleaned = _strip_sql_fences(raw)
    return cleaned if cleaned else None


def _generate_narrative_with_llm(
    question: str, query: str, rows: List[Dict[str, Any]], row_count: int
) -> Tuple[Optional[str], Optional[str]]:
    if not is_llm_active() or not rows:
        return None, None
    preview = json.dumps(rows[:10], default=str)
    prompt = (
        "Given the verified SQL result below, respond strictly as JSON with keys "
        '"interpretation" and "recommendation" (each 1 concise executive sentence). '
        "Do NOT invent numbers absent from the result.\n\n"
        f"Question: {question}\n"
        f"SQL: {query}\n"
        f"Total matched rows: {row_count}\n"
        f"Top rows JSON: {preview}"
    )
    raw = _call_llm_text(prompt)
    if not raw:
        return None, None
    try:
        cleaned = raw.strip()
        fenced = re.search(r"```(?:json)?\s*(.*?)```", cleaned, flags=re.IGNORECASE | re.DOTALL)
        if fenced:
            cleaned = fenced.group(1).strip()
        parsed = json.loads(cleaned)
        return parsed.get("interpretation"), parsed.get("recommendation")
    except Exception as exc:
        logger.warning("Failed to parse LLM narrative JSON: %s", exc)
        return None, None

def synthesize_query_for_question(question: str, df: pd.DataFrame, table_name: str = "dataset") -> str:
    q = question.lower()
    cols = [c.lower() for c in df.columns]
    
    # 1. E-Commerce domain
    if "category" in cols and "revenue" in cols:
        if "top" in q and ("category" in q or "categories" in q):
            return "SELECT category, ROUND(SUM(revenue), 2) AS total_revenue, ROUND(SUM(profit), 2) AS total_profit FROM dataset GROUP BY category ORDER BY total_revenue DESC LIMIT 5"
        if "profit" in q and ("trend" in q or "month" in q or "date" in q):
            return "SELECT SUBSTR(order_date, 1, 7) AS month, ROUND(SUM(revenue), 2) AS monthly_revenue, ROUND(SUM(profit), 2) AS monthly_profit FROM dataset GROUP BY month ORDER BY month ASC"
        if "region" in q:
            return "SELECT region, ROUND(SUM(revenue), 2) AS total_revenue, ROUND(AVG(profit), 2) AS avg_profit FROM dataset GROUP BY region ORDER BY total_revenue DESC"
        if "margin" in q or "loss" in q:
            return "SELECT sub_category, ROUND(SUM(revenue), 2) as revenue, ROUND(SUM(profit), 2) as profit, ROUND((SUM(profit)*100.0/SUM(revenue)), 2) as margin_pct FROM dataset GROUP BY sub_category ORDER BY margin_pct ASC LIMIT 5"
        if "payment" in q:
            return "SELECT payment_method, COUNT(*) AS transactions, ROUND(SUM(revenue), 2) AS total_volume FROM dataset GROUP BY payment_method ORDER BY total_volume DESC"
        if "discount" in q:
            return "SELECT discount, COUNT(*) as order_count, ROUND(AVG(revenue), 2) as avg_revenue FROM dataset GROUP BY discount ORDER BY discount ASC"

    # 2. Customer Transactions domain
    if "customer_id" in cols and "amount" in cols:
        if "top" in q and "customer" in q:
            return "SELECT customer_id, COUNT(*) AS orders, ROUND(SUM(amount), 2) AS total_spend FROM dataset GROUP BY customer_id ORDER BY total_spend DESC LIMIT 10"
        if "tier" in q or "loyalty" in q:
            return "SELECT loyalty_tier, COUNT(DISTINCT customer_id) AS customers, ROUND(SUM(amount), 2) AS total_revenue, ROUND(AVG(amount), 2) AS avg_ticket FROM dataset GROUP BY loyalty_tier ORDER BY total_revenue DESC"
        if "channel" in q:
            return "SELECT channel, COUNT(*) as volume, ROUND(SUM(amount), 2) as total_amount FROM dataset GROUP BY channel ORDER BY total_amount DESC"
        if "city" in q:
            return "SELECT city, COUNT(*) as orders, ROUND(SUM(amount), 2) as revenue FROM dataset GROUP BY city ORDER BY revenue DESC LIMIT 10"

    # 3. Retail Inventory domain
    if "stock_on_hand" in cols and "reorder_point" in cols:
        if "low stock" in q or "reorder" in q:
            return "SELECT sku, product_name, stock_on_hand, reorder_point, warehouse FROM dataset WHERE stock_on_hand <= reorder_point ORDER BY (stock_on_hand - reorder_point) ASC LIMIT 10"
        if "warehouse" in q:
            return "SELECT warehouse, COUNT(sku) as sku_count, SUM(stock_on_hand) as total_units FROM dataset GROUP BY warehouse ORDER BY total_units DESC"
        if "category" in cols:
            return "SELECT category, SUM(stock_on_hand) as total_stock, ROUND(AVG(unit_cost), 2) as avg_unit_cost FROM dataset GROUP BY category ORDER BY total_stock DESC"

    # 4. Food Delivery domain
    if "cuisine" in cols and "delivery_time_mins" in cols:
        if "cuisine" in q or "popular" in q:
            return "SELECT cuisine, COUNT(*) as order_count, ROUND(AVG(delivery_time_mins), 1) as avg_delivery_mins, ROUND(AVG(rating), 2) as avg_rating FROM dataset GROUP BY cuisine ORDER BY order_count DESC"
        if "delivery time" in q or "fastest" in q:
            return "SELECT cuisine, ROUND(AVG(delivery_time_mins), 1) as avg_mins FROM dataset GROUP BY cuisine ORDER BY avg_mins ASC"
        if "tip" in q or "driver" in q:
            return "SELECT cuisine, ROUND(AVG(tip), 2) as avg_tip, ROUND(AVG(total_amount), 2) as avg_order FROM dataset GROUP BY cuisine ORDER BY avg_tip DESC LIMIT 5"

    # 5. Banking Transactions domain
    if "is_high_value_flag" in cols:
        if "anomaly" in q or "flag" in q or "high value" in q:
            return "SELECT transaction_type, COUNT(*) as flag_count, ROUND(SUM(amount), 2) as total_flagged_amount FROM dataset WHERE is_high_value_flag = 1 GROUP BY transaction_type ORDER BY flag_count DESC"
        if "type" in q or "volume" in q:
            return "SELECT transaction_type, COUNT(*) as total_trans, ROUND(AVG(amount), 2) as avg_amount FROM dataset GROUP BY transaction_type ORDER BY total_trans DESC"

    # General fallback query: sample top columns
    num_cols = df.select_dtypes(include=["number"]).columns.tolist()
    cat_cols = df.select_dtypes(include=["object", "string"]).columns.tolist()
    
    if cat_cols and num_cols:
        return f"SELECT {cat_cols[0]}, ROUND(SUM({num_cols[0]}), 2) AS total_{num_cols[0]}, COUNT(*) AS count FROM dataset GROUP BY {cat_cols[0]} ORDER BY total_{num_cols[0]} DESC LIMIT 5"
    elif num_cols:
        return f"SELECT ROUND(AVG({num_cols[0]}), 2) AS avg_value, ROUND(SUM({num_cols[0]}), 2) AS total_value, COUNT(*) as total_rows FROM dataset"
    else:
        return "SELECT * FROM dataset LIMIT 10"

def generate_copilot_response(df: pd.DataFrame, question: str, sql_override: str = None) -> Dict[str, Any]:
    llm_query = None if sql_override else _synthesize_sql_with_llm(question, df)
    query = sql_override or llm_query or synthesize_query_for_question(question, df)
    used_llm = bool(llm_query)
    execution_result = execute_sandboxed_sql(df, query)

    # If an LLM-generated query hit a SQLite syntax/column error, retry safely with rule fallback
    if not execution_result["success"] and used_llm and not sql_override:
        fallback_query = synthesize_query_for_question(question, df)
        fallback_result = execute_sandboxed_sql(df, fallback_query)
        if fallback_result["success"]:
            query = fallback_query
            execution_result = fallback_result
            used_llm = False

    if not execution_result["success"]:
        return {
            "question": question,
            "query": query,
            "success": False,
            "error": execution_result["error"],
            "fact": "Execution was blocked or query syntax was invalid.",
            "calculation": f"Query: {query}",
            "interpretation": "The query could not be executed safely on the target schema.",
            "recommendation": "Review the column names in the Data Profiler tab and refine your query.",
            "chart_config": None,
            "llm_provider": settings.LLM_PROVIDER if used_llm else "mock",
        }
        
    rows = execution_result["rows"]
    cols = execution_result["columns"]
    
    # Generate Fact
    if len(rows) == 0:
        fact = "The query completed successfully, but zero matching records were found."
    elif len(rows) == 1:
        metrics_str = ", ".join([f"{k}: {v}" for k, v in rows[0].items()])
        fact = f"Calculated result: {metrics_str}."
    else:
        top_row = rows[0]
        first_col = cols[0]
        second_col = cols[1] if len(cols) > 1 else cols[0]
        fact = f"Top performer is '{top_row[first_col]}' with {second_col} = {top_row[second_col]} across {len(rows)} grouped segments."
        
    calculation = f"SQL: `{query}`. Verified with sqlglot AST sandboxing (read-only execution in {execution_result['execution_time_ms']}ms)."
    llm_interp, llm_rec = _generate_narrative_with_llm(question, query, rows, execution_result["row_count"])
    interpretation = llm_interp or f"Analyzed {execution_result['row_count']} total rows. Data exhibits significant concentration in leading categories, indicating primary drivers of business activity."
    recommendation = llm_rec or "Focus operational optimization and marketing campaigns on high-leverage segments while addressing lagging underperformers."
    
    # Chart configuration
    chart_config = None
    if len(rows) > 0 and len(cols) >= 2:
        x_col = cols[0]
        y_col = cols[1]
        chart_type = "bar"
        if "date" in x_col.lower() or "month" in x_col.lower() or "time" in x_col.lower():
            chart_type = "line"
        elif len(rows) <= 5 and any(term in y_col.lower() for term in ["revenue", "amount", "volume"]):
            chart_type = "pie"
            
        chart_config = {
            "type": chart_type,
            "x": [r[x_col] for r in rows],
            "y": [r[y_col] for r in rows],
            "x_label": x_col.replace("_", " ").title(),
            "y_label": y_col.replace("_", " ").title(),
            "title": f"{y_col.replace('_', ' ').title()} by {x_col.replace('_', ' ').title()}"
        }
        
    return {
        "question": question,
        "query": query,
        "success": True,
        "error": None,
        "fact": fact,
        "calculation": calculation,
        "interpretation": interpretation,
        "recommendation": recommendation,
        "columns": cols,
        "rows": rows[:10],
        "execution_time_ms": execution_result["execution_time_ms"],
        "chart_config": chart_config,
        "llm_provider": settings.LLM_PROVIDER if (used_llm or llm_interp) else "mock",
    }
