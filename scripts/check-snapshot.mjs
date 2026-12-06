import { createHash, randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { TextDecoder } from 'node:util';
import { fileURLToPath } from 'node:url';

const modulePath = fileURLToPath(import.meta.url);
const repositoryRoot = resolve(dirname(modulePath), '..');
const httpMethods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);
const utf8Decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function invariant(condition, message) {
  if (!condition) {
    throw new Error(`Invariant violated: ${message}`);
  }
}

async function readRequired(path, invariantName) {
  try {
    return await readFile(path);
  } catch (error) {
    throw new Error(`Invariant violated: ${invariantName} must be readable (${error.message})`);
  }
}

function decodeUtf8(bytes, invariantName) {
  let text;
  try {
    text = utf8Decoder.decode(bytes);
  } catch (error) {
    throw new Error(`Invariant violated: ${invariantName} must be valid UTF-8 (${error.message})`);
  }
  invariant(!text.startsWith('\uFEFF'), `${invariantName} must not begin with UTF-8 BOM`);
  return text;
}

async function validateSnapshot(root) {
  const versionPath = resolve(root, 'VERSION');
  const snapshotPath = resolve(root, 'openapi/openapi.json');
  const [versionBytes, snapshotBytes] = await Promise.all([
    readRequired(versionPath, 'VERSION'),
    readRequired(snapshotPath, 'openapi/openapi.json'),
  ]);

  const snapshotText = decodeUtf8(snapshotBytes, 'openapi/openapi.json');
  let openapi;
  try {
    openapi = JSON.parse(snapshotText);
  } catch (error) {
    throw new Error(`Invariant violated: openapi/openapi.json must be valid JSON (${error.message})`);
  }

  invariant(
    openapi !== null && typeof openapi === 'object' && !Array.isArray(openapi),
    'openapi/openapi.json root must be an object',
  );
  const info = openapi.info;
  invariant(
    info !== null && typeof info === 'object' && !Array.isArray(info),
    'openapi.info must be an object',
  );
  invariant(
    typeof info.version === 'string' && info.version.length > 0,
    'openapi.info.version must be a non-empty string',
  );

  const versionText = decodeUtf8(versionBytes, 'VERSION');
  invariant(
    versionText === `${info.version}\n`,
    'VERSION must equal openapi.info.version followed by one LF newline',
  );
  invariant(openapi.openapi === '3.1.0', 'openapi.openapi must equal 3.1.0');
  invariant(
    openapi.servers?.[0]?.url === 'https://vedismm.ru/api/v1',
    'first server URL must equal https://vedismm.ru/api/v1',
  );

  const paths = openapi.paths;
  invariant(paths && typeof paths === 'object' && !Array.isArray(paths), 'openapi.paths must be an object');
  invariant(
    !Object.keys(paths).some((path) => path === '/admin' || path.startsWith('/admin/')),
    'no path may equal /admin or begin with /admin/',
  );

  const operations = [];
  for (const [path, pathItem] of Object.entries(paths)) {
    invariant(
      pathItem && typeof pathItem === 'object' && !Array.isArray(pathItem),
      `path item ${path} must be an object`,
    );
    for (const [method, operation] of Object.entries(pathItem)) {
      if (httpMethods.has(method.toLowerCase())) {
        operations.push({ method: method.toUpperCase(), path, operation });
      }
    }
  }

  invariant(operations.length === 112, 'exactly 112 HTTP operations must exist');

  const operationIds = operations.map(({ method, path, operation }) => {
    const operationId = operation?.operationId;
    invariant(
      typeof operationId === 'string' && operationId.trim().length > 0,
      `${method} ${path} must have a non-empty operationId`,
    );
    return operationId;
  });
  invariant(new Set(operationIds).size === operations.length, 'all 112 operationId values must be unique');

  return {
    version: info.version,
    sha256: createHash('sha256').update(snapshotBytes).digest('hex'),
    operationCount: operations.length,
  };
}

export async function checkSnapshot(root) {
  const result = await validateSnapshot(resolve(root));
  const hashBytes = await readRequired(resolve(root, 'openapi.sha256'), 'openapi.sha256');
  const recordedHash = decodeUtf8(hashBytes, 'openapi.sha256');
  invariant(
    recordedHash.length === 65 && /^[0-9a-f]{64}\n$/.test(recordedHash),
    'openapi.sha256 must contain exactly 64 lowercase hexadecimal characters followed by one LF newline',
  );
  invariant(
    recordedHash === `${result.sha256}\n`,
    'snapshot SHA-256 mismatch: openapi.sha256 must equal the SHA-256 of the exact openapi/openapi.json bytes',
  );
  return result;
}

async function writeHashAtomically(root, digest) {
  const hashPath = resolve(root, 'openapi.sha256');
  const temporaryPath = `${hashPath}.tmp-${process.pid}-${randomUUID()}`;
  try {
    await writeFile(temporaryPath, `${digest}\n`, { encoding: 'utf8', flag: 'wx' });
    await rename(temporaryPath, hashPath);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function main() {
  const arguments_ = process.argv.slice(2);
  invariant(
    arguments_.length === 0 || (arguments_.length === 1 && arguments_[0] === '--write-hash'),
    'arguments must be empty or exactly --write-hash',
  );

  if (arguments_[0] === '--write-hash') {
    const { sha256 } = await validateSnapshot(repositoryRoot);
    await writeHashAtomically(repositoryRoot, sha256);
    console.log('Wrote openapi.sha256 atomically.');
    return;
  }

  const { operationCount } = await checkSnapshot(repositoryRoot);
  console.log(`Snapshot invariants satisfied (${operationCount} operations).`);
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(modulePath);
  } catch {
    return false;
  }
}

if (isDirectExecution()) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
