"""Backfill product specification fields from the OpenCart export.

The original seed only imported the commerce fields (title/price/stock). The
export also carries the bibliographic detail readers.jo shows on its product
pages (pages, format, year, language), so pull those across. Idempotent.
"""

import os

import openpyxl

from database import SessionLocal
from models import Product

XLSX_PATH = os.environ.get("XLSX_PATH", "/data/products.xlsx")


def clean_int(value, lo: int, hi: int) -> int | None:
    try:
        n = int(str(value).strip())
    except (TypeError, ValueError):
        return None
    return n if lo <= n <= hi else None


def clean_str(value) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def backfill(path: str = XLSX_PATH) -> int:
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb.active
    rows = ws.iter_rows(values_only=True)
    header = [str(h).strip() if h else "" for h in next(rows)]
    idx = {name: i for i, name in enumerate(header)}

    required = ["product_id", "total_pages", "book_language", "format_book", "year"]
    missing = [c for c in required if c not in idx]
    if missing:
        raise SystemExit(f"export is missing expected columns: {missing}")

    db = SessionLocal()
    updated = 0
    try:
        by_id = {p.id: p for p in db.query(Product).all()}
        for row in rows:
            pid = clean_int(row[idx["product_id"]], 1, 10**9)
            product = by_id.get(pid) if pid else None
            if not product:
                continue

            pages = clean_int(row[idx["total_pages"]], 1, 20000)
            year = clean_int(row[idx["year"]], 1400, 2100)
            fmt = clean_str(row[idx["format_book"]])
            lang = clean_str(row[idx["book_language"]])

            changed = False
            for field, value in (
                ("pages", pages),
                ("publication_year", year),
                ("book_format", fmt),
                ("language", lang),
            ):
                if value is not None and getattr(product, field) != value:
                    setattr(product, field, value)
                    changed = True
            if changed:
                updated += 1

        db.commit()
    finally:
        db.close()
    return updated


if __name__ == "__main__":
    count = backfill()
    print(f"backfill_specs: updated {count} product(s)")
