# Database Integrity Report — MiniBuild 50

## Schema & Integrity Verification

All ten projects store application data in normalized SQLAlchemy schemas managed by Flask-Migrate (Alembic). Every foreign-key constraint, check invariant, decimal/cent calculation, and migration revision was inspected across `projects/01-cafe-brand` through `projects/10-analytics`.

---

## Financial Precision & Domain Invariants

| # | Project | Monetary Representation | Integrity & Concurrency Controls |
| :---: | :--- | :--- | :--- |
| 01 | `01-cafe-brand` | `price_cents` (`Integer`) | Unique `PageSection.key`, status constraints (`new`, `contacted`, `archived`). |
| 02 | `02-digital-menu` | Integer cents (`subtotal_cents`, `tax_cents`, `total_cents`) | Snapshot copies `product_name` and `unit_price_cents` onto `OrderItem` / `OrderItemModifier` so deleting menu catalog rows never breaks historical orders (`ondelete="SET NULL"` + `"CASCADE"`). |
| 03 | `03-reservations` | N/A | Overlap conflict detector inspects active statuses on the same `table_id` & `reservation_date`; customer identity normalized into `customers` table. |
| 04 | `04-loyalty` | Points & stamps (`Integer`) | Immutable ledger (`PointsEntry`); `redeem_reward()` uses conditional SQL update `points_balance >= cost`; `use_voucher()` upgraded to atomic `UPDATE vouchers WHERE code = ... AND status = 'active'`. |
| 05 | `05-pos` | Integer cents + integer numerator/denominator tax (`85 / 1000`) | Half-up integer rounding; `SaleLine` snapshots SKU/price; `void_sale` marks status `"void"` rather than deleting receipts; commit wrapped with rollback. |
| 06 | `06-inventory` | `unit_cost_cents` (`Integer`), `Float` rounded `3` decimals | `record_movement()` upgraded to atomic conditional SQL `UPDATE ingredients WHERE ROUND(current_qty + delta, 3) >= 0`, preventing negative inventory under concurrent calls; purchase orders reject double-receiving (`409 conflict`). |
| 07 | `07-subscription` | Integer cents (`price_cents`, `amount_cents`) | Server computes `compute_amount_cents` from DB `Product` and `Plan`; atomic subscription + initial `Invoice` + `Order` commit with rollback; `cancelled` plans blocked from reactivation/renewal (`409`). |
| 08 | `08-events` | `price_cents` (`Integer`) | Both registration and cancellation acquire `_CAPACITY_LOCK` + SQLite `BEGIN IMMEDIATE`, preventing overbooking past `capacity`; `cancel_registration()` wrapped in `try/except: rollback()`. |
| 09 | `09-catering` | Integer cents (`subtotal_cents`, `setup_cents`, `total_cents`) | Guest bounds validated server-side against `Package.min_guests`/`max_guests`; strict transition state machine logged in `StageLog`. |
| 10 | `10-analytics` | Integer cents (`price_cents`, `total_cents`, `tax_cents`, `discount_cents`) | Server-side discount bounds check (`discount_cents <= subtotal`), bounded date ranges (`MAX_RANGE_DAYS = 366`), parameterized SQLite/SQLAlchemy aggregations, rollback guard on sale recording. |

---

## Indexing & Additive Alembic Migrations

Schema inspection identified foreign-key and status/query filter columns lacking explicit SQL indexes (`01`, `03`, `04`, `05`, `06`, `07`, `09`). Non-destructive `index=True` definitions were added across `domain_models.py` and compiled into verified additive Alembic migrations (non-destructive `CREATE INDEX` / `DROP INDEX`):

| Project | Revision ID | Indexes Added (`flask db upgrade` -> `downgrade` -> `upgrade` verified) |
| :--- | :--- | :--- |
| `01-cafe-brand` | `524012b9d88a` | `ix_inquiries_created_at`, `ix_inquiries_status`, `ix_page_sections_is_published` |
| `02-digital-menu` | `0df4a33d8f71` | Existing initial schema already indexes all foreign keys (`category_id`, `product_id`, `group_id`, `order_id`, `order_item_id`) |
| `03-reservations` | `edd7898686b5` | `ix_reservations_customer_id`, `ix_reservations_status`, `ix_reservations_table_id` |
| `04-loyalty` | `0c76d58a822d` | `ix_vouchers_reward_id` |
| `05-pos` | `b0fa4ed6aef1` | `ix_sales_cashier_id` |
| `06-inventory` | `04c4e3ba265d` | `ix_ingredients_supplier_id`, `ix_purchase_items_ingredient_id`, `ix_purchase_items_purchase_id`, `ix_purchases_supplier_id` |
| `07-subscription` | `af2953c95f5f` | `ix_invoices_subscription_id`, `ix_orders_invoice_id`, `ix_orders_subscription_id`, `ix_orders_user_id`, `ix_subscriptions_plan_id`, `ix_subscriptions_product_id`, `ix_subscriptions_status`, `ix_subscriptions_user_id` |
| `08-events` | `b750a08b462e` | Existing initial schema indexes `event_id` |
| `09-catering` | `69289f513aaf` | `ix_quote_items_quote_id`, `ix_quotes_customer_id`, `ix_quotes_package_id`, `ix_stage_logs_quote_id` |
| `10-analytics` | `e3e23abe05bb` | Existing initial schema indexes `sale_id`, `product_id` |
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
