import os
import tempfile

import pytest

# Must be set before `database` is imported so the engine binds to the temp file,
# and before `main` so cookies are storable over the test client's http:// URLs.
_TMP_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP_DB.close()
os.environ["DB_PATH"] = _TMP_DB.name
os.environ["COOKIE_SECURE"] = "0"

from fastapi.testclient import TestClient  # noqa: E402

import database  # noqa: E402
import main  # noqa: E402
import models  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _cleanup_db():
    yield
    os.unlink(_TMP_DB.name)


@pytest.fixture(autouse=True)
def reset_db():
    """Rebuild the schema and a small deterministic catalogue before each test."""
    models.Base.metadata.drop_all(bind=database.engine)
    models.Base.metadata.create_all(bind=database.engine)
    main._descendants_cache = None

    db = database.SessionLocal()
    try:
        books = models.Category(id=1, name="Books", parent_id=None, is_collection=False)
        fiction = models.Category(id=2, name="Fiction", parent_id=1, is_collection=False)
        toys = models.Category(id=3, name="Toys", parent_id=None, is_collection=False)
        db.add_all([books, fiction, toys])

        cheap = models.Product(
            id=10, title="Cheap Paperback", author="A. Writer", isbn="1111111111",
            price=5.0, special_price=None, quantity=10, status=True,
            primary_category_id=2, book_format="Paperback", pages=200,
            publication_year=2020, language="English", rating_sum=0, rating_count=0,
        )
        sale = models.Product(
            id=11, title="Discounted Hardback", author="B. Author", isbn="2222222222",
            price=30.0, special_price=20.0, quantity=5, status=True,
            primary_category_id=2, rating_sum=0, rating_count=0,
        )
        oos = models.Product(
            id=12, title="Sold Out Novel", author="C. Scribe", isbn="3333333333",
            price=15.0, special_price=None, quantity=0, status=True,
            primary_category_id=2, rating_sum=0, rating_count=0,
        )
        toy = models.Product(
            id=13, title="Wooden Puzzle", author=None, isbn=None,
            price=12.0, special_price=None, quantity=7, status=True,
            primary_category_id=3, rating_sum=0, rating_count=0,
        )
        hidden = models.Product(
            id=14, title="Unpublished Draft", author=None, isbn=None,
            price=9.0, special_price=None, quantity=3, status=False,
            primary_category_id=2, rating_sum=0, rating_count=0,
        )
        db.add_all([cheap, sale, oos, toy, hidden])
        db.flush()

        cheap.categories = [books, fiction]
        sale.categories = [books, fiction]
        oos.categories = [books, fiction]
        toy.categories = [toys]
        hidden.categories = [books]
        db.commit()
    finally:
        db.close()
    yield


@pytest.fixture
def client():
    with TestClient(main.app) as c:
        yield c


@pytest.fixture
def db():
    session = database.SessionLocal()
    try:
        yield session
    finally:
        session.close()


ADDRESS = {
    "email": "buyer@example.com",
    "telephone": "0790000000",
    "first_name": "Sami",
    "last_name": "Haddad",
    "address_1": "Building 5, Issa An-Nouri St",
    "city": "Amman",
    "country": "Jordan",
}


@pytest.fixture
def checkout_payload():
    return dict(ADDRESS)
