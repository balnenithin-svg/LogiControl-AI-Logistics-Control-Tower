import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Load environment variables (strictly server-side)
dotenv.config();

function getSupabaseAdmin(): SupabaseClient {
  const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment.');
  }

  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

export interface MonitorInputRecord {
  _id: string;
  orderId: string;
  operator: string;
  locations: any[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ImportReport {
  preImportCount: number;
  recordsSkippedExisting: number;
  recordsImported: number;
  recordsFailed: number;
  postImportCount: number;
  uniqueIdCount: number;
  orphansCount: number;
  existingRecordsUntouched: boolean;
  status: 'SUCCESS' | 'FAILED';
  errors: string[];
}

/**
 * Robust CSV parser supporting RFC 4180 standards:
 * Handles quoted fields, embedded commas, double-quote escaping (""), and multiline values (JSONB arrays).
 */
export function parseCSV(csvText: string): any[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  const len = csvText.length;
  for (let i = 0; i < len; i++) {
    const char = csvText[i];
    const nextChar = i + 1 < len ? csvText[i + 1] : '';

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped double quote
        currentField += '"';
        i++; // skip next quote
      } else {
        // Toggle quote state
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField);
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip LF after CR
      }
      currentRow.push(currentField);
      currentField = '';
      if (currentRow.length > 0 && currentRow.some(f => f.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some(f => f.trim().length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) return [];

  // Clean headers
  const headers = rows[0].map(h => h.trim().replace(/^[\uFEFF]/, '').replace(/^"|"$/g, ''));
  const records: any[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length === 0 || (row.length === 1 && !row[0].trim())) continue;
    const obj: any = {};
    for (let c = 0; c < headers.length; c++) {
      const header = headers[c];
      obj[header] = row[c] !== undefined ? row[c] : '';
    }
    records.push(obj);
  }

  return records;
}

/**
 * Normalizes raw parsed record into MonitorInputRecord
 */
export function normalizeRecord(raw: any): MonitorInputRecord | null {
  const _id = (raw._id || raw.id || raw.ID || '').toString().trim();
  const orderId = (raw.orderId || raw.OrderID || raw.order_id || '').toString().trim();
  const operator = (raw.operator || raw.Operator || 'System').toString().trim();

  if (!_id || !orderId) {
    return null;
  }

  let locations: any[] = [];
  const rawLoc = raw.locations || raw.Locations;

  if (Array.isArray(rawLoc)) {
    locations = rawLoc;
  } else if (typeof rawLoc === 'string' && rawLoc.trim().length > 0) {
    try {
      locations = JSON.parse(rawLoc);
      if (!Array.isArray(locations)) {
        locations = [];
      }
    } catch {
      // If double escaped or wrapped in quotes
      try {
        const unescaped = rawLoc.replace(/^"|"$/g, '').replace(/""/g, '"');
        locations = JSON.parse(unescaped);
      } catch (err) {
        console.warn(`Warning: Could not parse locations JSON for _id ${_id}:`, err);
        locations = [];
      }
    }
  }

  const createdAt = raw.createdAt || raw.created_at || new Date().toISOString();
  const updatedAt = raw.updatedAt || raw.updated_at || new Date().toISOString();

  return {
    _id,
    orderId,
    operator,
    locations,
    createdAt,
    updatedAt
  };
}

/**
 * Executes server-side batched import
 */
export async function executeBatchedImport(records: MonitorInputRecord[]): Promise<ImportReport> {
  const supabaseAdmin = getSupabaseAdmin();
  const errors: string[] = [];

  console.log('\n======================================================');
  console.log('[MONITORS IMPORT ENGINE] Starting pre-flight checks...');
  console.log('======================================================');

  // 1. Query existing _id values from public.monitors_logistics
  const { data: existingMonitors, error: prefetchError } = await supabaseAdmin
    .from('monitors_logistics')
    .select('_id, orderId, createdAt');

  if (prefetchError) {
    throw new Error(`Failed to query existing monitors_logistics: ${prefetchError.message}`);
  }

  const existingIdSet = new Set<string>((existingMonitors || []).map(m => m._id));
  const preImportCount = existingIdSet.size;
  console.log(`[PRE-FLIGHT] Existing monitors count in database: ${preImportCount}`);

  // 2. Query existing OrderID values from public.orders_logistics (foreign key verification)
  const { data: existingOrders, error: ordersError } = await supabaseAdmin
    .from('orders_logistics')
    .select('OrderID');

  if (ordersError) {
    throw new Error(`Failed to query orders_logistics for foreign key verification: ${ordersError.message}`);
  }

  const validOrderIds = new Set<string>((existingOrders || []).map(o => o.OrderID));
  console.log(`[PRE-FLIGHT] Valid orders in database for FK verification: ${validOrderIds.size}`);

  // 3. Filter candidates:
  // - Skip existing records (guarantees existing 179 records are untouched)
  // - Verify FK constraint (orderId must exist in orders_logistics)
  let skippedExisting = 0;
  let skippedInvalidFk = 0;
  const candidates: MonitorInputRecord[] = [];

  for (const rec of records) {
    if (existingIdSet.has(rec._id)) {
      skippedExisting++;
      continue;
    }

    if (!validOrderIds.has(rec.orderId)) {
      console.warn(`[WARNING] Skipping record _id=${rec._id}: OrderID ${rec.orderId} does not exist in orders_logistics (FK violation prevented).`);
      skippedInvalidFk++;
      errors.push(`Record _id=${rec._id} rejected: OrderID ${rec.orderId} is not in orders_logistics.`);
      continue;
    }

    candidates.push(rec);
  }

  console.log(`[PRE-FLIGHT] Total records provided: ${records.length}`);
  console.log(`[PRE-FLIGHT] Skipped existing records: ${skippedExisting}`);
  if (skippedInvalidFk > 0) {
    console.log(`[PRE-FLIGHT] Skipped invalid FK records: ${skippedInvalidFk}`);
  }
  console.log(`[PRE-FLIGHT] New records queued for insertion: ${candidates.length}`);

  let importedCount = 0;
  let failedCount = 0;

  // 4. Batch Insertion
  // Requirement: Use small batches of ~10–15 records. Isolate large records (e.g. ORD177) into single inserts.
  const STANDARD_BATCH_SIZE = 12;
  let currentBatch: MonitorInputRecord[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const isLargeRecord = candidate.orderId === 'ORD177' || (candidate.locations && candidate.locations.length > 300);

    // If current candidate is unusually large, flush previous batch first, then insert large record alone
    if (isLargeRecord) {
      if (currentBatch.length > 0) {
        await insertBatch(currentBatch);
        currentBatch = [];
      }
      console.log(`[BATCH ENGINE] Isolating large record (${candidate.orderId}, ${candidate.locations?.length || 0} waypoints)...`);
      await insertBatch([candidate]);
      continue;
    }

    currentBatch.push(candidate);

    if (currentBatch.length >= STANDARD_BATCH_SIZE) {
      await insertBatch(currentBatch);
      currentBatch = [];
    }
  }

  // Flush remaining batch
  if (currentBatch.length > 0) {
    await insertBatch(currentBatch);
    currentBatch = [];
  }

  async function insertBatch(batch: MonitorInputRecord[]) {
    try {
      const payload = batch.map(b => ({
        _id: b._id,
        orderId: b.orderId,
        operator: b.operator,
        locations: b.locations,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt
      }));

      // Direct INSERT (NOT upsert, strictly preserving existing records untouched)
      const { data, error } = await supabaseAdmin
        .from('monitors_logistics')
        .insert(payload);

      if (error) {
        console.error(`[ERROR] Batch insert failed: ${error.message}`);
        // If batch fails, attempt single fallback inserts to isolate problem row
        for (const single of batch) {
          const { error: sErr } = await supabaseAdmin
            .from('monitors_logistics')
            .insert({
              _id: single._id,
              orderId: single.orderId,
              operator: single.operator,
              locations: single.locations,
              createdAt: single.createdAt,
              updatedAt: single.updatedAt
            });
          if (sErr) {
            console.error(`  -> Failed single record _id=${single._id} (${single.orderId}): ${sErr.message}`);
            failedCount++;
            errors.push(`Insert failed for _id=${single._id} (${single.orderId}): ${sErr.message}`);
          } else {
            importedCount++;
          }
        }
      } else {
        importedCount += batch.length;
        const progressPct = Math.round((importedCount / candidates.length) * 100);
        console.log(`[BATCH PROGRESS] Inserted batch of ${batch.length} rows. Total imported: ${importedCount}/${candidates.length} (${progressPct}%).`);
      }
    } catch (err: any) {
      console.error(`[EXCEPTION] Batch insertion error: ${err.message}`);
      failedCount += batch.length;
      errors.push(`Exception in batch insertion: ${err.message}`);
    }
  }

  // 5. Post-Import Verification
  console.log('\n======================================================');
  console.log('[MONITORS IMPORT ENGINE] Running post-import verification...');
  console.log('======================================================');

  const { count: postCount, error: countErr } = await supabaseAdmin
    .from('monitors_logistics')
    .select('*', { count: 'exact', head: true });

  if (countErr) {
    throw new Error(`Failed to verify post-import count: ${countErr.message}`);
  }

  const finalPostCount = postCount || 0;

  // Verify unique _id count
  const { data: allIds, error: allIdsErr } = await supabaseAdmin
    .from('monitors_logistics')
    .select('_id, orderId');

  const uniqueIdSet = new Set<string>((allIds || []).map(r => r._id));
  const uniqueIdCount = uniqueIdSet.size;

  // Verify foreign key integrity (orphans = 0)
  let orphanCount = 0;
  for (const item of (allIds || [])) {
    if (!validOrderIds.has(item.orderId)) {
      orphanCount++;
    }
  }

  // Verify that all original 179 records still exist
  let originalPreserved = true;
  for (const oldId of existingIdSet) {
    if (!uniqueIdSet.has(oldId)) {
      originalPreserved = false;
      break;
    }
  }

  const isSuccess = finalPostCount === 507 && orphanCount === 0 && failedCount === 0;

  return {
    preImportCount,
    recordsSkippedExisting: skippedExisting,
    recordsImported: importedCount,
    recordsFailed: failedCount,
    postImportCount: finalPostCount,
    uniqueIdCount,
    orphansCount: orphanCount,
    existingRecordsUntouched: originalPreserved,
    status: isSuccess ? 'SUCCESS' : 'FAILED',
    errors
  };
}

// Standalone execution handler when run directly: npx tsx scripts/import_monitors.ts [csv_file_path]
async function run() {
  getSupabaseAdmin();
  const args = process.argv.slice(2);
  let csvPath = args[0];

  const possiblePaths = [
    csvPath,
    './monitors.csv',
    './monitors_logistics.csv',
    './monitors_cleaned.csv',
    './cleaned_monitors.csv',
    './src/data/monitors.csv',
    './src/data/monitors_logistics.csv',
    '../monitors.csv'
  ].filter(Boolean) as string[];

  let targetPath = '';
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      targetPath = p;
      break;
    }
  }

  if (!targetPath) {
    console.log('[INFO] No CSV file found at default locations.');
    console.log('[INFO] Checked locations:', possiblePaths);
    console.log('[INFO] Server-side import engine is fully initialized and operational.');
    console.log('[INFO] You can execute this script with: npx tsx scripts/import_monitors.ts <path-to-csv>');
    return;
  }

  console.log(`[IMPORT] Reading CSV from: ${targetPath}`);
  const csvText = fs.readFileSync(targetPath, 'utf-8');
  const rawRecords = parseCSV(csvText);
  console.log(`[IMPORT] Parsed ${rawRecords.length} raw rows from CSV.`);

  const validRecords: MonitorInputRecord[] = [];
  for (const raw of rawRecords) {
    const normalized = normalizeRecord(raw);
    if (normalized) {
      validRecords.push(normalized);
    }
  }

  console.log(`[IMPORT] Successfully validated ${validRecords.length} structured monitor records.`);
  const report = await executeBatchedImport(validRecords);

  console.log('\n======================================================');
  console.log('FINAL BATCH IMPORT REPORT:');
  console.log('======================================================');
  console.log(`- Pre-import count: ${report.preImportCount}`);
  console.log(`- Records skipped (existing): ${report.recordsSkippedExisting}`);
  console.log(`- Records imported: ${report.recordsImported}`);
  console.log(`- Records failed: ${report.recordsFailed}`);
  console.log(`- Post-import count: ${report.postImportCount}`);
  console.log(`- Unique _id count: ${report.uniqueIdCount}`);
  console.log(`- Foreign key verification (orphans = 0): ${report.orphansCount === 0 ? 'VERIFIED (0 orphans)' : `${report.orphansCount} orphans found`}`);
  console.log(`- Confirmation that existing 179 records were untouched: ${report.existingRecordsUntouched ? 'CONFIRMED (Untouched)' : 'WARNING (Modified)'}`);
  console.log(`- Final status: ${report.status}`);
  console.log('======================================================\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().catch(err => {
    console.error('Fatal import error:', err);
    process.exit(1);
  });
}
