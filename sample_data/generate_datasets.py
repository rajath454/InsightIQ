"""
InsightIQ - Synthetic Sample Data Generator
Generates 5 realistic, industry-standard business datasets:
1. E-Commerce Sales (Orders, Profit, Categories, Regions)
2. Customer Transactions (RFM Segmentation Ready)
3. Retail Inventory (SKUs, Stock Levels, Reorder Points)
4. Food Delivery (Delivery Durations, Cuisines, Ratings)
5. Banking Transactions (Deposits, Withdrawals, Anomalies)

All data is purely synthetic and labeled for analytical demonstrations.
"""

import csv
import random
import os
from datetime import datetime, timedelta

# Set fixed seed for deterministic reproducibility
random.seed(42)

OUTPUT_DIR = os.path.dirname(os.path.abspath(__file__))

def random_date(start: datetime, end: datetime) -> datetime:
    delta = end - start
    random_seconds = random.randint(0, int(delta.total_seconds()))
    return start + timedelta(seconds=random_seconds)

def generate_ecommerce_sales(num_rows: int = 1500):
    filepath = os.path.join(OUTPUT_DIR, "ecommerce_sales.csv")
    categories = {
        "Technology": ["Laptops", "Smartphones", "Audio", "Accessories"],
        "Furniture": ["Chairs", "Desks", "Bookcases", "Tables"],
        "Office Supplies": ["Paper", "Binders", "Storage", "Pens"]
    }
    regions = ["North", "South", "East", "West", "Central"]
    payment_methods = ["Credit Card", "Debit Card", "UPI", "Net Banking", "Cash on Delivery"]
    
    start_date = datetime(2024, 1, 1)
    end_date = datetime(2024, 12, 31)
    
    rows = []
    customer_ids = [f"CUST-{1000 + i}" for i in range(250)]
    
    for i in range(1, num_rows + 1):
        cat = random.choice(list(categories.keys()))
        sub_cat = random.choice(categories[cat])
        
        # Base pricing
        if cat == "Technology":
            unit_price = round(random.uniform(50.0, 1200.0), 2)
            quantity = random.choices([1, 2, 3, 4, 5, 25], weights=[60, 20, 10, 5, 4, 1])[0]
        elif cat == "Furniture":
            unit_price = round(random.uniform(40.0, 600.0), 2)
            quantity = random.randint(1, 4)
        else:
            unit_price = round(random.uniform(5.0, 80.0), 2)
            quantity = random.randint(1, 10)
            
        # Intentional slight imperfections for data quality testing
        discount = round(random.choice([0.0, 0.05, 0.10, 0.15, 0.20]), 2)
        if random.random() < 0.03:
            discount = ""  # Missing discount
            
        category_val = cat
        if random.random() < 0.02:
            category_val = f" {cat} "  # Whitespace inconsistency
            
        gross_sales = round(quantity * unit_price, 2)
        disc_amt = round(gross_sales * (float(discount) if discount != "" else 0.0), 2)
        net_revenue = round(gross_sales - disc_amt, 2)
        margin_pct = random.uniform(0.12, 0.35)
        profit = round(net_revenue * margin_pct - (net_revenue * 0.05), 2)
        
        order_date = random_date(start_date, end_date).strftime("%Y-%m-%d")
        
        rows.append({
            "order_id": f"ORD-{20240000 + i}",
            "order_date": order_date,
            "customer_id": random.choice(customer_ids),
            "category": category_val,
            "sub_category": sub_cat,
            "region": random.choice(regions),
            "quantity": quantity,
            "unit_price": unit_price,
            "discount": discount,
            "revenue": net_revenue,
            "profit": profit,
            "payment_method": random.choice(payment_methods),
            "is_returned": "Yes" if random.random() < 0.04 else "No"
        })
        
    # Inject a few duplicate rows to test duplicate detection
    for _ in range(15):
        rows.append(random.choice(rows).copy())

    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated: {filepath} ({len(rows)} rows)")

def generate_customer_transactions(num_rows: int = 2000):
    filepath = os.path.join(OUTPUT_DIR, "customer_transactions.csv")
    channels = ["Online", "Mobile App", "In-Store"]
    tiers = ["Bronze", "Silver", "Gold", "Platinum"]
    statuses = ["Completed", "Completed", "Completed", "Refunded", "Failed"]
    cities = ["New York", "Chicago", "San Francisco", "Austin", "Seattle", "Boston"]
    
    start_date = datetime(2024, 1, 1)
    end_date = datetime(2024, 12, 31)
    
    rows = []
    # 400 distinct customers with varying frequencies
    customers = [f"USR-{2000 + i}" for i in range(400)]
    
    for i in range(1, num_rows + 1):
        cust = random.choice(customers)
        status = random.choice(statuses)
        amount = round(random.exponential(scale=75.0) if hasattr(random, 'exponential') else random.uniform(15.0, 350.0), 2)
        if amount < 5.0:
            amount = 12.50
            
        # Outlier
        if random.random() < 0.005:
            amount = round(amount * 18, 2)
            
        tx_date = random_date(start_date, end_date).strftime("%Y-%m-%d %H:%M:%S")
        
        rows.append({
            "transaction_id": f"TXN-{100000 + i}",
            "customer_id": cust,
            "transaction_timestamp": tx_date,
            "amount": amount,
            "channel": random.choice(channels),
            "loyalty_tier": random.choice(tiers),
            "status": status,
            "city": random.choice(cities)
        })
        
    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated: {filepath} ({len(rows)} rows)")

def generate_retail_inventory(num_rows: int = 800):
    filepath = os.path.join(OUTPUT_DIR, "retail_inventory.csv")
    categories = ["Apparel", "Footwear", "Home Goods", "Sporting Goods", "Beauty"]
    warehouses = ["WH-EAST-1", "WH-WEST-1", "WH-CENTRAL-1", "WH-SOUTH-1"]
    
    rows = []
    for i in range(1, num_rows + 1):
        cat = random.choice(categories)
        unit_cost = round(random.uniform(8.0, 150.0), 2)
        markup = random.uniform(1.4, 2.2)
        unit_price = round(unit_cost * markup, 2)
        reorder_point = random.randint(20, 100)
        
        # Some items out of stock or low stock
        stock = random.choices([0, random.randint(1, 15), random.randint(20, 300)], weights=[5, 10, 85])[0]
        
        rows.append({
            "sku": f"SKU-{cat[:3].upper()}-{10000 + i}",
            "product_name": f"{cat} Item #{i}",
            "category": cat,
            "warehouse": random.choice(warehouses),
            "stock_on_hand": stock,
            "reorder_point": reorder_point,
            "reorder_quantity": reorder_point * 2,
            "unit_cost": unit_cost,
            "unit_retail_price": unit_price,
            "lead_time_days": random.randint(3, 21),
            "is_discontinued": "False" if random.random() > 0.05 else "True"
        })
        
    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated: {filepath} ({len(rows)} rows)")

def generate_food_delivery(num_rows: int = 1200):
    filepath = os.path.join(OUTPUT_DIR, "food_delivery.csv")
    cuisines = ["Italian", "Mexican", "Indian", "Japanese", "American", "Thai", "Healthy"]
    start_date = datetime(2024, 6, 1)
    end_date = datetime(2024, 12, 31)
    
    rows = []
    for i in range(1, num_rows + 1):
        cuisine = random.choice(cuisines)
        subtotal = round(random.uniform(18.0, 95.0), 2)
        fee = round(random.choice([2.99, 3.99, 4.99, 0.0]), 2)
        tip = round(random.choice([0.0, 2.0, 3.0, 5.0, round(subtotal * 0.15, 2)]), 2)
        total = round(subtotal + fee + tip, 2)
        delivery_time = int(random.gauss(32, 8))
        if delivery_time < 12:
            delivery_time = 15
            
        rating = random.choices([5, 4, 3, 2, 1, ""], weights=[50, 25, 10, 5, 3, 7])[0]
        status = "Delivered" if random.random() > 0.03 else "Cancelled"
        
        rows.append({
            "order_id": f"FD-{500000 + i}",
            "customer_id": f"CUST-{random.randint(100, 600)}",
            "cuisine": cuisine,
            "order_time": random_date(start_date, end_date).strftime("%Y-%m-%d %H:%M:%S"),
            "delivery_time_mins": delivery_time,
            "subtotal": subtotal,
            "delivery_fee": fee,
            "tip": tip,
            "total_amount": total,
            "rating": rating,
            "status": status
        })
        
    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated: {filepath} ({len(rows)} rows)")

def generate_banking_transactions(num_rows: int = 1500):
    filepath = os.path.join(OUTPUT_DIR, "banking_transactions.csv")
    tx_types = ["POS", "ATM_Withdrawal", "Online_Payment", "ACH_Transfer", "Wire_Transfer"]
    categories = ["Groceries", "Dining", "Utilities", "Travel", "Electronics", "Healthcare", "Transfer"]
    start_date = datetime(2024, 1, 1)
    end_date = datetime(2024, 12, 31)
    
    rows = []
    accounts = [f"ACC-{88000 + i}" for i in range(150)]
    balances = {acc: round(random.uniform(2500.0, 25000.0), 2) for acc in accounts}
    
    for i in range(1, num_rows + 1):
        acc = random.choice(accounts)
        tx_type = random.choice(tx_types)
        cat = random.choice(categories)
        
        if tx_type == "Wire_Transfer" and random.random() < 0.05:
            # High-value outlier transaction
            amount = round(random.uniform(9000.0, 45000.0), 2)
            is_flagged = True
        else:
            amount = round(random.uniform(8.0, 450.0), 2)
            is_flagged = False
            
        balances[acc] = round(balances[acc] - amount if balances[acc] > amount else balances[acc] + 1000.0, 2)
        
        rows.append({
            "transaction_id": f"BNK-{900000 + i}",
            "account_number": acc,
            "timestamp": random_date(start_date, end_date).strftime("%Y-%m-%d %H:%M:%S"),
            "transaction_type": tx_type,
            "merchant_category": cat,
            "amount": amount,
            "balance_after": balances[acc],
            "is_high_value_flag": "True" if is_flagged else "False"
        })
        
    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated: {filepath} ({len(rows)} rows)")

if __name__ == "__main__":
    print("Generating synthetic datasets for InsightIQ...")
    generate_ecommerce_sales()
    generate_customer_transactions()
    generate_retail_inventory()
    generate_food_delivery()
    generate_banking_transactions()
    print("All 5 datasets successfully generated in sample_data/.")
