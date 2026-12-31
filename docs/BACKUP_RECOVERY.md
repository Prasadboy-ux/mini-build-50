# Backup & Recovery Guide — MiniBuild 50

## 1. Persistent Data Scope

When deployed with SQLite, all persistent application data for `<slug>` lives in `projects/<slug>/instance/<slug>.db` (or the path specified by `DATABASE_URL`). Uploaded assets are static local assets (`assets/images/`), and operational logs rotate inside `instance/logs/<slug>.log`.

---

## 2. Backup Procedures

### Hot Online SQLite Backup (Safe While Running)
Never copy an active `.db` file blindly while writes occur (this risks torn SQLite pages). Use SQLite's online backup API via Python or `sqlite3`:

```bash
python -c "
import sqlite3, pathlib
src = sqlite3.connect('projects/01-cafe-brand/instance/01-cafe-brand.db')
dst = sqlite3.connect('backups/01-cafe-brand-backup.db')
with dst:
    src.backup(dst)
dst.close()
src.close()
"
```

For PostgreSQL (`DATABASE_URL`), use standard logical snapshots:
```bash
pg_dump --format=custom --no-owner "$DATABASE_URL" > "backups/<slug>-$(date +%F).dump"
```

### Recommended Retention Schedule
- **Transactional / POS / Inventory (`02`, `03`, `04`, `05`, `06`, `07`, `08`, `09`):** Hourly incremental or daily online backup; keep `7` daily, `4` weekly, and `3` monthly archives off-host (encrypted at rest).
- **Content / Analytics (`01`, `10`):** Daily snapshot after business closing (`closing/export.csv` or DB snapshot); keep `30` days.

---

## 3. Restore & Recovery Verification

1. **Stop the WSGI process** targeting the affected `<slug>`.
2. **Preserve the damaged database** (`cp instance/<slug>.db instance/<slug>.corrupt.bak`).
3. **Restore backup and verify integrity:**
```bash
cp backups/01-cafe-brand-backup.db projects/01-cafe-brand/instance/01-cafe-brand.db
sqlite3 projects/01-cafe-brand/instance/01-cafe-brand.db "PRAGMA integrity_check;"
# Expect: ok
```
4. **Apply any newer migrations without destroying data:**
```bash
cd projects/01-cafe-brand
python -m flask --app wsgi db upgrade
```
5. **Start WSGI** and verify `GET /health/ready` returns `{"status": "ready", "database": "ok"}`.

---

## 4. Migration Rollback Procedure

All new schema additions (`01`, `03`, `04`, `05`, `06`, `07`, `09` index migrations) were verified non-destructive (`flask db upgrade` → `flask db downgrade` → `flask db upgrade`). To step back a single migration safely:

```bash
cd projects/<slug>
# Take a backup first, then downgrade one revision
python -m flask --app wsgi db downgrade -1
```
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
