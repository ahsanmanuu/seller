# Sovereign Storefront Studio — Troubleshooting & Common Issues

This guide provides fast diagnosis and resolution steps for common setup, AI generation, database, editor, and publishing issues.

---

## 1. AI Generation Issues

### Issue: AI Not Responding or Times Out
- **Cause**: Missing or invalid third-party API key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) or network proxy block.
- **Fix**: Switch to **Mock AI Mode** in `.env`:
  ```env
  AI_PROVIDER="mock"
  ```
  Restart your development server. Mock AI generates complete storefront blueprints offline with zero network calls.

### Issue: Malformed JSON or Schema Rejection
- **Cause**: LLM response violated Zod schema constraints.
- **Fix**: The built-in autonomous repair loop (`lib/ai/repair.ts`) automatically attempts up to 3 repair retries. If the output remains irrecoverable, it safely falls back to one of the 10 verified category templates in `lib/ai/fallback-templates.ts`.

---

## 2. Database & Seeding Issues

### Issue: Database Connection Failed (`P1001: Can't reach database server`)
- **Cause**: PostgreSQL is not running or `DATABASE_URL` in `.env` is incorrect.
- **Fix**:
  1. Verify PostgreSQL service status:
     ```bash
     pg_isready
     ```
  2. If running locally with Docker:
     ```bash
     docker run --name sellerhub-postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16-alpine
     ```
  3. Ensure `DATABASE_URL` in `.env` matches:
     ```env
     DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sellerhub?schema=public"
     ```

### Issue: Migration Errors or Out-of-Sync Schema
- **Cause**: Prisma schema changed without updating the database.
- **Fix**:
  ```bash
  npx prisma db push --force-reset
  npm run seed
  ```

---

## 3. Publishing & Localhost Server Issues

### Issue: Publish Port `4100` Already in Use (`EADDRINUSE`)
- **Cause**: Another service or previous publish server is occupying port `4100`.
- **Fix**: The server script `scripts/serve-published.mjs` automatically detects port conflicts and binds to the next available port (`4101`, `4102`). Check your terminal output for the bound URL:
  ```
  [PublishServer] Port 4100 was busy; bound successfully to http://localhost:4101
  ```

### Issue: Published Site Shows Blank or 404
- **Cause**: The storefront has not been published yet, or the `storeId` does not match the output folder.
- **Fix**:
  1. Trigger publish from the Visual Editor toolbar or via curl:
     ```bash
     curl -X POST http://localhost:3000/api/store/publish -H "Content-Type: application/json" -d '{"storeId":"store_artisan_crafts"}'
     ```
  2. Verify that `/published/{storeId}/index.html` exists on disk.
  3. Open `http://localhost:4100/{storeId}`.

---

## 4. Editor Canvas & Preview Issues

### Issue: Empty Product Data in Product Grid
- **Cause**: Database has no active products, or active filter category has no matching items.
- **Fix**:
  1. Run `npm run seed` to populate 10 baseline GI-tagged artisan products.
  2. In the Visual Editor toolbar, switch Data Source mode from `live` to `sample` mode to view the guaranteed baseline collection.
  3. In the Product Grid inspector, set Category Filter to `All`.

### Issue: Missing Product or Hero Images
- **Cause**: Unsplash URLs blocked by local network or image deleted.
- **Fix**: The storefront engine includes an automatic missing image fallback:
  - In React components: `ImagePlaceholder` displays an artisan SVG icon.
  - In published HTML: `onerror="this.src='assets/images/placeholder.svg'"` automatically displays the fallback crest without breaking layouts.

### Issue: Visual Changes in Editor Not Showing in Draft Preview
- **Cause**: Draft changes not yet saved to the store state.
- **Fix**:
  1. Click **"Save Draft"** (`Ctrl+S`) in the Top Toolbar.
  2. Refresh the `/preview/draft` tab. Draft Preview reads the latest persisted state.

