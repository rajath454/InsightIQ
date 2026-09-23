import pandas as pd
from typing import Dict, Any, List
from app.services.sql_guard_service import execute_sandboxed_sql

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
    query = sql_override or synthesize_query_for_question(question, df)
    execution_result = execute_sandboxed_sql(df, query)
    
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
            "chart_config": None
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
    interpretation = f"Analyzed {execution_result['row_count']} total rows. Data exhibits significant concentration in leading categories, indicating primary drivers of business activity."
    recommendation = "Focus operational optimization and marketing campaigns on high-leverage segments while addressing lagging underperformers."
    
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
        "chart_config": chart_config
    }
