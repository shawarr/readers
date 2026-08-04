"""Idempotent schema migration for the renovation database.

`Base.metadata.create_all` happily creates brand-new tables but will never add a
column to a table that already exists, so the extra product/user/order fields
introduced by the reviews + checkout work need explicit ALTERs. Safe to re-run.
"""

import os
import sqlite3

DB_PATH = os.environ.get("DB_PATH", "/data/readers.db")

# table -> [(column, DDL type + default)]
NEW_COLUMNS = {
    "products": [
        ("publisher", "VARCHAR"),
        ("book_format", "VARCHAR"),
        ("pages", "INTEGER"),
        ("publication_year", "INTEGER"),
        ("language", "VARCHAR"),
        ("rating_sum", "INTEGER NOT NULL DEFAULT 0"),
        ("rating_count", "INTEGER NOT NULL DEFAULT 0"),
    ],
    "users": [
        ("telephone", "VARCHAR"),
        ("newsletter", "BOOLEAN DEFAULT 0"),
    ],
    "reviews": [
        ("session_token", "VARCHAR"),
    ],
    "orders": [
        ("user_id", "INTEGER"),
        ("email", "VARCHAR"),
        ("telephone", "VARCHAR"),
        ("first_name", "VARCHAR"),
        ("last_name", "VARCHAR"),
        ("address_1", "VARCHAR"),
        ("address_2", "VARCHAR"),
        ("city", "VARCHAR"),
        ("area", "VARCHAR"),
        ("postcode", "VARCHAR"),
        ("country", "VARCHAR"),
        ("shipping_method", "VARCHAR"),
        ("payment_method", "VARCHAR"),
        ("comment", "TEXT"),
        ("special_requests", "TEXT"),
        ("subtotal", "FLOAT DEFAULT 0"),
        ("shipping_cost", "FLOAT DEFAULT 0"),
        ("discount", "FLOAT DEFAULT 0"),
        ("coupon_code", "VARCHAR"),
    ],
}


def existing_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    return {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}


def table_exists(conn: sqlite3.Connection, table: str) -> bool:
    row = conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?", (table,)
    ).fetchone()
    return row is not None


def migrate(db_path: str = DB_PATH) -> list[str]:
    applied: list[str] = []
    conn = sqlite3.connect(db_path)
    try:
        for table, columns in NEW_COLUMNS.items():
            if not table_exists(conn, table):
                continue  # create_all will build it fresh with the right shape
            have = existing_columns(conn, table)
            for name, ddl in columns:
                if name not in have:
                    conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}")
                    applied.append(f"{table}.{name}")
        conn.commit()
    finally:
        conn.close()
    return applied


if __name__ == "__main__":
    changes = migrate()
    print(f"migrate: applied {len(changes)} column(s)")
    for change in changes:
        print(f"  + {change}")
