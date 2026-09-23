import time
import sqlite3
import pandas as pd
from typing import Dict, Any, Tuple
import sqlglot
from sqlglot import exp

FORBIDDEN_AST_NODES = (
    exp.Drop,
    exp.Delete,
    exp.Update,
    exp.Insert,
    exp.Alter,
    exp.Command,
    exp.TruncateTable,
)

def validate_sql_safety(query: str) -> Tuple[bool, str]:
    cleaned = query.strip()
    if not cleaned:
        return False, "Query is empty."
        
    try:
        parsed_expressions = sqlglot.parse(cleaned)
    except Exception as e:
        return False, f"SQL Syntax Error: {str(e)}"
        
    if not parsed_expressions or any(expr is None for expr in parsed_expressions):
        return False, "Unable to parse SQL statement."
        
    if len(parsed_expressions) > 1:
        return False, "Multi-statement execution is forbidden for security."
        
    expression = parsed_expressions[0]
    
    # Check for forbidden mutations
    for node in expression.walk():
        if isinstance(node, FORBIDDEN_AST_NODES):
            return False, f"Forbidden SQL operation detected: '{node.key.upper()}'. Only read-only SELECT queries are permitted."
            
    # Top-level expression must be a Select or Union
    if not isinstance(expression, (exp.Select, exp.Union)):
        return False, "Only read-only SELECT queries are allowed."
        
    return True, "AST Validation Passed (Read-Only Guaranteed)"

def execute_sandboxed_sql(df: pd.DataFrame, query: str, table_name: str = "dataset") -> Dict[str, Any]:
    # 1. AST Safety Validation
    is_safe, message = validate_sql_safety(query)
    if not is_safe:
        return {
            "success": False,
            "error": message,
            "columns": [],
            "rows": [],
            "row_count": 0,
            "execution_time_ms": 0.0,
            "ast_validated": False
        }
        
    # Standardize table references
    # Replace common aliases with 'dataset'
    normalized_query = query.replace(" data ", f" {table_name} ").replace("DATA", table_name)
    
    start_time = time.time()
    try:
        conn = sqlite3.connect(":memory:")
        df.to_sql(table_name, conn, index=False, if_exists="replace")
        # Also expose as 'data' alias for convenience
        df.to_sql("data", conn, index=False, if_exists="replace")
        
        result_df = pd.read_sql_query(normalized_query, conn)
        conn.close()
        
        # Enforce max 500 rows return cap
        capped_df = result_df.head(500)
        execution_time_ms = round((time.time() - start_time) * 1000, 2)
        
        return {
            "success": True,
            "error": None,
            "columns": list(capped_df.columns),
            "rows": capped_df.replace({pd.NA: None, float("nan"): None}).to_dict(orient="records"),
            "row_count": len(result_df),
            "execution_time_ms": execution_time_ms,
            "ast_validated": True
        }
    except Exception as e:
        execution_time_ms = round((time.time() - start_time) * 1000, 2)
        return {
            "success": False,
            "error": str(e),
            "columns": [],
            "rows": [],
            "row_count": 0,
            "execution_time_ms": execution_time_ms,
            "ast_validated": True
        }
