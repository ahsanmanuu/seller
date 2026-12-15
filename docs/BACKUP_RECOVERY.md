# SellerHub Backup and Recovery

## Scope

SellerHub persists state in three places:

1. **Supabase Postgres**: stores, products, orders, customers, compliance records, builder projects, flows, sync ledgers, audit data.
2. **Supabase Storage**: `product-images`, `store-assets`, `order-documents`.
3. **Local JSON data directory** (`SELLERHUB_DATA_DIR`, default project `data/`): in-memory database snapshot, builder state, and generated app data used by the current runtime.

## Targets

| Metric | Target |
| --- | --- |
| RPO (database) | <= 15 minutes (Supabase PITR) |
| RPO (storage) | <= 24 hours |
| RTO (database) | <= 2 hours |
| RTO (storage) | <= 4 hours |
| Restore drill | Quarterly |

## What to back up

### Supabase database

- Enable the provider's automated daily backups and point-in-time recovery on the production project.
- Before every migration, take a manual snapshot or logical dump:

```powershell
pg_dump "$env:DATABASE_URL" --format=custom --file "backups\sellerhub_$(Get-Date -Format yyyyMMdd_HHmmss).dump"
```

- Verify the dump is non-empty and can be listed:

```powershell
pg_restore --list "backups\sellerhub_YYYYMMDD_HHMMSS.dump" | Select-Object -First 40
```

### Supabase Storage

- Mirror the three buckets to a second region or object store with versioning enabled. `product-images` and `store-assets` are public-read; `order-documents` is private.
- Keep object versioning on `order-documents` for at least the statutory retention period.
- Record bucket policies alongside the backup so a restore reproduces access controls.

### Local JSON data

- Snapshot `SELLERHUB_DATA_DIR` on a schedule if the runtime still writes JSON state.
- Stop the app or use a filesystem snapshot before copying to avoid torn writes.
- Include `.env` separately in a secret manager, never in the data backup.

## Restore procedure

### 1. Database restore to a fresh project

```powershell
# Create an empty Supabase project or database, then:
pg_restore --clean --if-exists --no-owner --no-privileges `
  --dbname "$env:DATABASE_URL" "backups\sellerhub_YYYYMMDD_HHMMSS.dump"
```

To rebuild an empty project from scratch, set `DATABASE_URL` and run `npm run db:migrate` (applies `000`-`006`). If restoring a dump that already contains migrations `001`-`005`, re-apply `migrations/006_hardening_and_launch_readiness.sql` only when the hardening policies/function are missing. Then run:

```powershell
npm run verify:rls
```

The gate must print `PASS`.

### 2. Storage restore

- Restore `product-images`, `store-assets`, and `order-documents` into the same bucket names.
- Recreate the storage policies from migration 006 if the restore target is a new project.
- Confirm bucket visibility (`product-images`/`store-assets` public, `order-documents` private) and signed URL generation after restore.

### 3. Local JSON restore

- Restore `SELLERHUB_DATA_DIR` from the snapshot while the app is stopped.
- Start the app and confirm seeded stores, products, and orders load.
- Check `/health` and `/api/admin/observability`.

### 4. Application configuration

- Restore `.env` values from the secret manager.
- Set `NODE_ENV=production` and all required secrets.
- Run `npm run build` and `npm test` against the restored environment.
- Start the server and execute the final smoke test in `docs/LAUNCH_CHECKLIST.md`.

## Restore drill checklist

- [ ] Backup file selected and checksum recorded.
- [ ] Restore completed into an isolated environment.
- [ ] Row counts reconcile with the source (orders, customers, products, builder projects).
- [ ] RLS gate passes.
- [ ] Private `order-documents` objects cannot be read anonymously.
- [ ] Signed URLs work for store staff.
- [ ] Webhook replay protection table restored and idempotency works.
- [ ] Admin observability and alerts work.
- [ ] Restore time recorded against the RTO target.
- [ ] Findings and fixes filed before the next drill.

## Failure scenarios

| Scenario | Action |
| --- | --- |
| Bad migration | Roll back to the pre-migration snapshot, fix migration, re-run in staging first. |
| Accidental data deletion | Use PITR to restore to just before deletion; reconcile orders and compliance logs. |
| Storage object loss | Restore from the object-store mirror; verify signed URL access. |
| Secret leakage | Rotate the affected secret, redeploy, invalidate sessions/tokens, audit admin and webhook logs. |
| Region outage | Fail over to the mirrored project and storage; update DNS and provider webhook URLs. |

## Verification commands

```powershell
npm run build
npm test
npm run test:verify
npm run verify:rls
psql "$env:DATABASE_URL" -f scripts/verify_rls.sql
```

Record the date, operator, backup identifier, restore duration, and any issues in the incident log.
