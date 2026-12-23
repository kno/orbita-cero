#!/usr/bin/env node
// Orbita Cero asset generation pipeline (S11).
//
// Generates images and audio via the Pollinations API and writes them to
// assets/generated/, updating assets/manifest.json status per asset.
//
// The API key is read only here, at build time, from pollinations.txt in
// the repo root. It is never logged, never written to the manifest, and
// never referenced from src/ or shipped to the browser.
//
// Usage:
//   node tools/generate-assets/generate.mjs [--dry-run] [--only <id-substring>]
//                                             [--concurrency N] [--force]
//
// No npm dependencies: native fetch and fs only (Node 20+).
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifestPath = resolve(root, 'assets', 'manifest.json');
const outputDir = resolve(root, 'assets', 'generated');
const keyPath = resolve(root, 'pollinations.txt');
const BASE_URL = 'https://gen.pollinations.ai';

const CATEGORIES = new Set([
  'characters', 'backgrounds', 'enemies', 'bosses', 'weapons',
  'powerups', 'ui', 'music', 'sfx',
]);
const KINDS = new Set(['image', 'audio']);
const IMAGE_EXT = /\.(?:jpg|jpeg|png)$/i;
const AUDIO_EXT = /\.(?:mp3|wav|ogg)$/i;
const MAX_ATTEMPTS_PER_MODEL = 4;
const BASE_BACKOFF_MS = 1000;
const REQUEST_TIMEOUT_MS = 180_000;

let aborted = false;
process.on('SIGINT', () => {
  if (!aborted) {
    aborted = true;
    console.log('\n[signal] SIGINT received: finishing in-flight assets, starting no new ones...');
  }
});

function parseArgs(argv) {
  const args = { dryRun: false, only: null, concurrency: 3, force: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--force') args.force = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--only') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error('--only requires a substring argument');
      args.only = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--only=')) args.only = arg.slice('--only='.length);
    else if (arg === '--concurrency') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error('--concurrency requires a number argument');
      args.concurrency = Number(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--concurrency=')) args.concurrency = Number(arg.slice('--concurrency='.length));
    else throw new Error(`unknown argument: ${arg}`);
  }
  if (!Number.isInteger(args.concurrency) || args.concurrency < 1) {
    throw new Error('--concurrency must be a positive integer');
  }
  if (args.only !== null && args.only === '') throw new Error('--only requires a non-empty substring');
  return args;
}

function printHelp() {
  console.log(`Usage: node tools/generate-assets/generate.mjs [--dry-run] [--only <id-substring>] [--concurrency N] [--force]

  --dry-run        validate the manifest and print the plan (no network, no key read)
  --only <substr>  generate only assets whose id contains the substring (case-insensitive)
  --concurrency N  max parallel requests (default 3)
  --force          regenerate files that already exist (default: skip existing)
`);
}

function loadManifest() {
  if (!existsSync(manifestPath)) {
    throw new Error(`manifest not found at ${manifestPath} (run: node tools/generate-assets/build-manifest.mjs)`);
  }
  const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!parsed || !Array.isArray(parsed.assets)) {
    throw new Error('manifest must be an object with an assets array');
  }
  return parsed;
}

function validateManifest(manifest) {
  const errors = [];
  const ids = new Set();
  const files = new Set();
  for (const asset of manifest.assets) {
    const label = asset?.id ?? '(missing id)';
    if (typeof asset?.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(asset.id)) {
      errors.push(`${label}: invalid id`);
    } else if (ids.has(asset.id)) {
      errors.push(`${label}: duplicate id`);
    }
    ids.add(asset.id);
    if (!KINDS.has(asset?.kind)) errors.push(`${label}: invalid kind`);
    if (!CATEGORIES.has(asset?.category)) errors.push(`${label}: invalid category`);
    if (typeof asset?.prompt !== 'string' || asset.prompt.trim().length <= 20) {
      errors.push(`${label}: prompt must be non-empty and longer than 20 characters`);
    }
    if (typeof asset?.model !== 'string' || asset.model.length === 0) {
      errors.push(`${label}: model must be a non-empty string`);
    }
    if (typeof asset?.file !== 'string' || asset.file.includes('/') || asset.file.includes('\\') || asset.file.includes('..')) {
      errors.push(`${label}: file must be a bare filename`);
    } else if (files.has(asset.file)) {
      errors.push(`${label}: duplicate file ${asset.file}`);
    }
    files.add(asset?.file);
    if (asset?.kind === 'image') {
      if (!Number.isInteger(asset.width) || asset.width <= 0) errors.push(`${label}: width must be a positive integer`);
      if (!Number.isInteger(asset.height) || asset.height <= 0) errors.push(`${label}: height must be a positive integer`);
      if (!Number.isInteger(asset.seed)) errors.push(`${label}: seed must be an integer`);
      if (!IMAGE_EXT.test(asset.file ?? '')) errors.push(`${label}: image file must have an image extension`);
    } else if (asset?.kind === 'audio') {
      if (!AUDIO_EXT.test(asset.file ?? '')) errors.push(`${label}: audio file must have an audio extension`);
    }
  }
  return errors;
}

function readKey() {
  if (!existsSync(keyPath)) {
    throw new Error(`API key file not found at ${keyPath} (expected a single line starting with sk_)`);
  }
  const key = readFileSync(keyPath, 'utf8').trim();
  if (!key) throw new Error('API key file is empty');
  if (!key.startsWith('sk_')) throw new Error('API key file does not start with sk_');
  return key; // never log this value
}

function buildUrl(asset, model) {
  const params = new URLSearchParams({ model });
  if (asset.kind === 'image') {
    params.set('width', String(asset.width));
    params.set('height', String(asset.height));
    params.set('seed', String(asset.seed));
    params.set('nologo', 'true');
    return `${BASE_URL}/image/${encodeURIComponent(asset.prompt)}?${params}`;
  }
  return `${BASE_URL}/audio/${encodeURIComponent(asset.prompt)}?${params}`;
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function fetchWithTimeout(url, key) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`request timed out after ${REQUEST_TIMEOUT_MS}ms`)), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${key}`, Accept: '*/*' },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAssetBytes(asset, model, key) {
  let lastError = new Error('no attempt made');
  for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt += 1) {
    if (aborted) throw new Error('aborted before request');
    const url = buildUrl(asset, model);
    try {
      const response = await fetchWithTimeout(url, key);
      if (response.ok) {
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length === 0) {
          lastError = new Error(`empty response body from ${model}`);
        } else {
          return { bytes, contentType: response.headers.get('content-type') ?? '' };
        }
      } else {
        const snippet = (await response.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200);
        lastError = new Error(`HTTP ${response.status} from ${model}${snippet ? `: ${snippet}` : ''}`);
        if (response.status !== 429 && response.status < 500) {
          // Non-retryable client error for this model: try the next fallback.
          throw lastError;
        }
      }
    } catch (error) {
      // fetchWithTimeout throws the lastError for non-retryable statuses;
      // network errors and timeouts are retryable.
      if (error === lastError && /HTTP \d+/.test(error.message) && !/HTTP (429|5\d\d)/.test(error.message)) {
        throw error;
      }
      lastError = error;
    }
    if (attempt < MAX_ATTEMPTS_PER_MODEL && !aborted) {
      const backoff = BASE_BACKOFF_MS * 2 ** (attempt - 1);
      console.log(`  [${asset.id}] attempt ${attempt}/${MAX_ATTEMPTS_PER_MODEL} failed (${lastError.message}); retrying in ${backoff}ms...`);
      await sleep(backoff);
    }
  }
  throw lastError;
}

async function generateOne(asset, key) {
  const models = [asset.model, ...(asset.fallbackModels ?? [])];
  let lastError = null;
  for (const model of models) {
    if (aborted) return { outcome: 'aborted' };
    console.log(`[${asset.id}] ${asset.kind} via ${model} -> ${asset.file}`);
    try {
      const { bytes, contentType } = await fetchAssetBytes(asset, model, key);
      const dest = resolve(outputDir, asset.file);
      const tmp = resolve(outputDir, `.${asset.id}.${process.pid}.tmp`);
      writeFileSync(tmp, bytes);
      renameSync(tmp, dest);
      const expectedExt = asset.kind === 'image' ? 'image/' : 'audio/';
      if (!contentType.startsWith(expectedExt)) {
        console.log(`  [${asset.id}] warning: unexpected content-type "${contentType || 'missing'}" for ${asset.kind}`);
      }
      return { outcome: 'done', modelUsed: model, bytes: bytes.length, contentType };
    } catch (error) {
      lastError = error;
      console.log(`  [${asset.id}] model ${model} failed: ${error.message}`);
      if (aborted) return { outcome: 'aborted' };
    }
  }
  return { outcome: 'failed', error: lastError?.message ?? 'unknown error' };
}

// Serialize manifest writes through a promise chain; each write is atomic
// (temp file + rename) so Ctrl-C mid-write cannot corrupt the manifest.
let manifestWriteQueue = Promise.resolve();
function persistManifest(manifest) {
  manifestWriteQueue = manifestWriteQueue.then(() => {
    const tmp = `${manifestPath}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    renameSync(tmp, manifestPath);
  });
  return manifestWriteQueue;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const manifest = loadManifest();
  const errors = validateManifest(manifest);
  if (errors.length > 0) {
    console.error('Manifest validation failed:');
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }

  let selected = manifest.assets;
  if (args.only !== null) {
    const needle = args.only.toLowerCase();
    selected = selected.filter((asset) => asset.id.toLowerCase().includes(needle));
    if (selected.length === 0) {
      console.error(`--only "${args.only}" matched no asset ids`);
      process.exit(1);
    }
  }

  if (args.dryRun) {
    console.log(`Dry run: ${selected.length} asset(s) planned, no network calls, key not read.`);
    for (const asset of selected) {
      const dims = asset.kind === 'image' ? ` ${asset.width}x${asset.height} seed=${asset.seed}` : '';
      console.log(`  ${asset.id} [${asset.kind}/${asset.category}] ${asset.model} -> assets/generated/${asset.file}${dims}`);
    }
    return;
  }

  const key = readKey();
  mkdirSync(outputDir, { recursive: true });

  const counts = { done: 0, failed: 0, skipped: 0, aborted: 0 };
  let cursor = 0;

  async function worker() {
    while (cursor < selected.length && !aborted) {
      const asset = selected[cursor];
      cursor += 1;
      const dest = resolve(outputDir, asset.file);
      if (!args.force && existsSync(dest) && statSync(dest).size > 0) {
        console.log(`[${asset.id}] skipping existing assets/generated/${asset.file} (use --force to regenerate)`);
        counts.skipped += 1;
        continue;
      }
      const result = await generateOne(asset, key);
      if (result.outcome === 'done') {
        asset.status = 'done';
        asset.modelUsed = result.modelUsed;
        asset.bytes = result.bytes;
        delete asset.error;
        console.log(`[${asset.id}] OK ${result.bytes} bytes via ${result.modelUsed} (${result.contentType || 'unknown content-type'})`);
        counts.done += 1;
      } else if (result.outcome === 'failed') {
        asset.status = 'failed';
        asset.error = result.error;
        delete asset.modelUsed;
        delete asset.bytes;
        console.log(`[${asset.id}] FAILED: ${result.error}`);
        counts.failed += 1;
      } else {
        counts.aborted += 1;
      }
      await persistManifest(manifest);
    }
  }

  const workers = Array.from({ length: Math.min(args.concurrency, selected.length) }, () => worker());
  await Promise.all(workers);
  await manifestWriteQueue;

  console.log(`Finished: ${counts.done} done, ${counts.failed} failed, ${counts.skipped} skipped${counts.aborted ? `, ${counts.aborted} aborted` : ''}.`);
  if (aborted) {
    console.error('Run aborted by signal; manifest saved with per-asset status.');
    process.exit(130);
  }
  if (counts.failed > 0) process.exit(1);
}

try {
  await main();
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
