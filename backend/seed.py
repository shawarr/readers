"""One-time import from the real readers.jo OpenCart product export."""
import datetime
import os

import openpyxl

from database import Base, engine, SessionLocal
from models import Category, Product, product_categories

XLSX_PATH = os.environ.get("XLSX_PATH", "/data/products.xlsx")
AUTHORS_XLSX_PATH = os.environ.get("AUTHORS_XLSX_PATH", "/data/authors.xlsx")

# id -> (name, parent_id)
CATEGORY_TREE = {
    59: ("Books", None),
    63: ("Little Readers", 59),
    87: ("Children's Books 0-3", 63),
    88: ("Picture Books", 63),
    89: ("Children's Fiction 6-8", 63),
    90: ("Children's Fiction 8-10", 63),
    91: ("Children's Fiction 10-12", 63),
    92: ("Children's Fiction 12-14", 63),
    93: ("Children's Poetry & Classics", 63),
    94: ("Children's Character & Series", 63),
    95: ("Activity Books", 63),
    96: ("Children's Reference", 63),
    97: ("Workbooks / Study Guides", 63),
    64: ("Teen & Young Adult", 59),
    98: ("Young Adult Fiction", 64),
    99: ("Young Adult Reference", 64),
    65: ("Adults & General Classification", 59),
    100: ("Arts & Photography", 65),
    101: ("Coffee Table", 65),
    102: ("Cookbooks", 65),
    103: ("Politics & Social Sciences", 65),
    104: ("Biographies & Memoirs", 65),
    106: ("History", 65),
    108: ("Science", 65),
    109: ("Philosophy & Religion", 65),
    110: ("Health, Fitness & Dieting", 65),
    111: ("Spirituality", 65),
    112: ("Self-Help", 65),
    113: ("Family", 65),
    114: ("Reference", 65),
    115: ("Business, Finance & Economy", 65),
    116: ("Graphic Novels, Comics & Manga", 65),
    117: ("Literature & Fiction", 65),
    118: ("Mystery, Thriller & Suspense", 65),
    119: ("Science Fiction & Fantasy", 65),
    120: ("Historical Fiction", 65),
    121: ("Romance", 65),
    140: ("Reading Is Resistance", 65),
    66: ("Arabic Books", 59),
    122: ("قصص أطفال", 66),
    123: ("مراجع أطفال", 66),
    124: ("شعر و أدب", 66),
    125: ("قصص عربية", 66),
    126: ("أعمال مترجمة", 66),
    127: ("طبخ", 66),
    128: ("السيرة الذاتية", 66),
    129: ("تاريخ و مراجع", 66),
    130: ("سياسة", 66),
    131: ("فكر وفلسفة", 66),
    132: ("دين", 66),
    133: ("إدارة و أعمال", 66),
    134: ("مساعدة الذات", 66),
    60: ("Toys", None),
    67: ("Board Games", 60),
    68: ("Puzzles", 60),
    69: ("Educational Toys", 60),
    139: ("General Toys", 60),
    61: ("Gadgets & Accessories", None),
    70: ("Book Accessories", 61),
    71: ("Accessories", 61),
    83: ("Book Lights and Lamps", 61),
    84: ("Bookmarks", 61),
    85: ("Reading Glasses and Magnifiers", 61),
    138: ("Other Book Accessories", 61),
    62: ("Stationery", None),
    72: ("Home & Lifestyle", 62),
    73: ("Arts & Crafts", 62),
    74: ("Notebooks & Journals", 62),
    75: ("Calendars & Diaries", 62),
    76: ("Giftwrap", 62),
    86: ("General Stationery", 62),
    9999: ("Collections", None),
    141: ("New Titles", 9999),
    142: ("Readers Recommends", 9999),
    143: ("BookTok", 9999),
    146: ("Hydro Flask", 9999),
}


def image_url_from_name(image_name: str | None) -> str | None:
    if not image_name:
        return None
    base, _, _ext = image_name.rpartition(".")
    if not base:
        return None
    return f"https://readers.jo/image/cache/{base}-600x770.jpg"


def run():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    for cid, (name, parent_id) in CATEGORY_TREE.items():
        db.add(Category(id=cid, name=name, parent_id=parent_id, is_collection=(parent_id == 9999)))
    db.commit()

    wb = openpyxl.load_workbook(XLSX_PATH, read_only=True, data_only=True)

    author_names: dict[int, str] = {}
    if os.path.exists(AUTHORS_XLSX_PATH):
        awb = openpyxl.load_workbook(AUTHORS_XLSX_PATH, read_only=True, data_only=True)
        aws = awb["Authors id CSV"]
        for row in aws.iter_rows(min_row=2, values_only=True):
            author_id, name = row[1], row[2]
            if author_id is not None and name:
                author_names[int(author_id)] = str(name).strip()

    product_author_ids: dict[int, list[int]] = {}
    aws2 = wb["Authors"]
    for row in aws2.iter_rows(min_row=2, values_only=True):
        product_id = row[0]
        authors_field = row[9]
        if not product_id or not authors_field:
            continue
        ids = []
        for part in str(authors_field).split(","):
            part = part.strip()
            if part.isdigit():
                ids.append(int(part))
        if ids:
            product_author_ids[int(product_id)] = ids

    specials: dict[int, float] = {}
    today = datetime.date.today()
    ws = wb["Specials"]
    rows = ws.iter_rows(min_row=2, values_only=True)
    for row in rows:
        product_id, _group, _priority, price, date_start, date_end = row
        try:
            start = datetime.date.fromisoformat(str(date_start)[:10]) if date_start else None
            end = datetime.date.fromisoformat(str(date_end)[:10]) if date_end else None
        except ValueError:
            start = end = None
        if start and end and start <= today <= end and price is not None:
            existing = specials.get(product_id)
            if existing is None or price < existing:
                specials[product_id] = float(price)

    ws = wb["Products"]
    rows = ws.iter_rows(min_row=2, values_only=True)
    count = 0
    batch = []
    for row in rows:
        (
            product_id, name, categories, sku, upc, ean, jan, isbn, mpn, location,
            quantity, model, manufacturer, image_name, shipping, price, points,
            date_added, date_modified, date_available, weight, weight_unit,
            length, width, height, length_unit, status, tax_class_id,
            description, short_description, meta_title, meta_description,
            meta_keywords, stock_status_id, store_ids, layout, related_ids,
            tags, sort_order, subtract, minimum,
        ) = row

        if not name or price is None:
            continue

        cat_ids = []
        if categories:
            for part in str(categories).split(","):
                part = part.strip()
                if part.isdigit():
                    cid = int(part)
                    if cid in CATEGORY_TREE:
                        cat_ids.append(cid)

        primary_cat = None
        for cid in cat_ids:
            if CATEGORY_TREE[cid][1] is not None:
                primary_cat = cid
                break
        if primary_cat is None and cat_ids:
            primary_cat = cat_ids[0]

        added_dt = None
        if isinstance(date_added, datetime.datetime):
            added_dt = date_added
        elif isinstance(date_added, str) and len(date_added) >= 10:
            try:
                added_dt = datetime.datetime.fromisoformat(date_added)
            except ValueError:
                added_dt = None

        author_str = None
        seen_ids = []
        for aid in product_author_ids.get(int(product_id), []):
            if aid not in seen_ids and aid in author_names:
                seen_ids.append(aid)
        if seen_ids:
            author_str = ", ".join(author_names[aid] for aid in seen_ids)

        product = Product(
            id=int(product_id),
            title=str(name).strip(),
            author=author_str,
            isbn=str(isbn) if isbn else (str(sku) if sku else None),
            price=float(price),
            special_price=specials.get(int(product_id)),
            quantity=int(quantity) if quantity is not None else 0,
            status=bool(status),
            image_url=image_url_from_name(image_name),
            description=str(description) if description else None,
            primary_category_id=primary_cat,
            date_added=added_dt,
        )
        batch.append((product, cat_ids))
        db.add(product)
        count += 1

        if count % 1000 == 0:
            db.commit()
            for p, cids in batch:
                for cid in cids:
                    db.execute(product_categories.insert().values(product_id=p.id, category_id=cid))
            db.commit()
            batch = []
            print(f"...{count} products imported")

    db.commit()
    for p, cids in batch:
        for cid in cids:
            db.execute(product_categories.insert().values(product_id=p.id, category_id=cid))
    db.commit()

    print(f"Done. {count} products imported.")
    db.close()


if __name__ == "__main__":
    run()
