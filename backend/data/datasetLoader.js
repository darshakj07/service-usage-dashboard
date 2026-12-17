import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAndNormalizeDataset } from '../utils/dataValidation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Points reliably to <project-root>/service-usage.json without duplicating the file
export const DEFAULT_DATASET_PATH = path.resolve(
  __dirname,
  '../../service-usage.json'
);

let cachedDataset = null;
let cachedMtimeMs = null;
let cachedPath = null;

/**
 * Reads, validates, and caches the root service-usage.json dataset.
 * Automatically invalidates cache if the underlying file's mtime changes.
 */
export function loadDataset(datasetPath = DEFAULT_DATASET_PATH) {
  const resolvedPath = path.resolve(datasetPath);

  if (!fs.existsSync(resolvedPath)) {
    const error = new Error(`Dataset file not found at ${resolvedPath}`);
    error.statusCode = 500;
    throw error;
  }

  const stats = fs.statSync(resolvedPath);

  if (
    cachedDataset &&
    cachedPath === resolvedPath &&
    cachedMtimeMs === stats.mtimeMs
  ) {
    return cachedDataset;
  }

  const rawContent = fs.readFileSync(resolvedPath, 'utf-8');
  let parsed;
  try {
    parsed = JSON.parse(rawContent);
  } catch (parseErr) {
    const error = new Error(
      `Failed to parse dataset JSON: ${parseErr.message}`
    );
    error.statusCode = 500;
    throw error;
  }

  const normalized = validateAndNormalizeDataset(parsed);
  const result = {
    ...normalized,
    sourceFile: path.basename(resolvedPath),
    lastModified: stats.mtime.toISOString(),
  };

  cachedDataset = result;
  cachedMtimeMs = stats.mtimeMs;
  cachedPath = resolvedPath;

  return result;
}

export function clearDatasetCache() {
  cachedDataset = null;
  cachedMtimeMs = null;
  cachedPath = null;
}
