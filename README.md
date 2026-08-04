# Readers Bookshop

A rebuild of [readers.jo](https://readers.jo) (currently OpenCart) as a FastAPI + React
storefront with a staff admin panel. Deployed at
[readers.shawar.xyz](https://readers.shawar.xyz).

## How the shop actually works

Two constraints drive most of the design, and both differ from typical e-commerce
defaults:

- **No online payments.** Payment is Cash on Delivery, Card on Delivery (courier
  terminal), or Pay in Store. Nothing is charged on the website.
- **Stock is never decremented by the website.** An online order is a *request*.
  Staff pick it, close the invoice at the physical register, and hand it to the
  courier who collects payment. Quantities are kept in step with the shop's POS by
  a scheduled sync; staff can also correct them in the admin between runs, but
  checkout itself never touches stock.

There are no digital gift certificates (gift cards are physical, sold in store)
and no returns flow (the shop has no returns policy).

## Layout

```
backend/     FastAPI + SQLAlchemy + SQLite
  main.py            storefront API
  admin.py           staff API (/api/admin), separate auth
  models.py          schema
  migrate.py         idempotent ALTER TABLEs, run at import
  test_api.py        storefront tests
  test_admin.py      admin tests
frontend/    React 19 + Vite + Tailwind v4
  src/               storefront
  src/admin/         admin SPA (lazy-loaded, separate chunk)
```

## Running it

Backend:

```bash
cd backend
python -m venv venv && ./venv/bin/pip install -r requirements.txt
DB_PATH=../data/readers.db ./venv/bin/uvicorn main:app --port 9001
```

Frontend (proxies `/api` to port 9001):

```bash
cd frontend && npm install && npm run dev
```

Tests:

```bash
cd backend && ./venv/bin/python -m pytest
```

## Deploying

Backend runs as a Docker container bind-mounting the data directory:

```bash
cd backend
docker build -t readers-backend:latest .
docker rm -f readers-backend
docker run -d --name readers-backend --restart unless-stopped \
  -p 127.0.0.1:9001:8000 \
  -v /opt/readers-renovation/data:/data -e DB_PATH=/data/readers.db \
  readers-backend:latest
```

> The container runs as uid 1000. If the mounted data directory is root-owned,
> every write fails with `attempt to write a readonly database` while reads keep
> working — the site looks fine and silently drops every order. Keep it
> `chown 1000:1000`.

Frontend is a static build served by nginx:

```bash
cd frontend && npm run build
rsync -a --delete dist/ /var/www/readers.shawar.xyz/html/
```

## Admin

Create the first staff account:

```bash
docker exec readers-backend python create_staff.py "Name" username --role admin
```

Then sign in at `/admin`. Staff authentication is deliberately separate from
customer accounts: its own table, its own cookie, a 12-hour session, and no path
by which a customer session is accepted. Order status moves
`placed → confirmed → ready → out_for_delivery → completed` (or `cancelled`), and
every admin mutation is written to an audit log.

## Data

The `data/` directory is gitignored. It holds the live SQLite database — real
customer orders, contact details and staff password hashes — plus the OpenCart
spreadsheet exports used to seed the catalogue.

Product imagery is hotlinked from `readers.jo`; if that host blocks hotlinking or
goes down, every image on the site breaks.
