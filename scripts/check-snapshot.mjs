import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const versionPath = resolve(repositoryRoot, 'VERSION');
const snapshotPath = resolve(repositoryRoot, 'openapi/openapi.json');
const hashPath = resolve(repositoryRoot, 'openapi.sha256');
const httpMethods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);

function invariant(condition, message) {
  if (!condition) {
    throw new Error(`Invariant violated: ${message}`);
  }
}

async function readRequired(path, invariantName, options) {
  try {
    return await readFile(path, options);
  } catch (error) {
    throw new Error(`Invariant violated: ${invariantName} must be readable (${error.message})`);
  }
}

async function loadSnapshot() {
  const [versionBytes, snapshotBytes] = await Promise.all([
    readRequired(versionPath, 'VERSION'),
    readRequired(snapshotPath, 'openapi/openapi.json'),
  ]);

  let openapi;
  try {
    openapi = JSON.parse(snapshotBytes.toString('utf8'));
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

  const version = versionBytes.toString('utf8').trim();
  invariant(version === info.version, 'VERSION must equal openapi.info.version');
  invariant(openapi.openapi === '3.1.0', 'openapi.openapi must equal 3.1.0');
  invariant(
    openapi.servers?.[0]?.url === 'https://vedismm.ru/api/v1',
    'first server URL must equal https://vedismm.ru/api/v1',
  );

  const paths = openapi.paths;
  invariant(paths && typeof paths === 'object' && !Array.isArray(paths), 'openapi.paths must be an object');
  invariant(
    !Object.keys(paths).some((path) => path.startsWith('/admin')),
    'no path may begin with /admin',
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

  invariant(operations.length === 83, 'exactly 83 HTTP operations must exist');

  const operationIds = operations.map(({ method, path, operation }) => {
    const operationId = operation?.operationId;
    invariant(
      typeof operationId === 'string' && operationId.trim().length > 0,
      `${method} ${path} must have a non-empty operationId`,
    );
    return operationId;
  });
  invariant(new Set(operationIds).size === 83, 'all 83 operationId values must be unique');

  return {
    digest: createHash('sha256').update(snapshotBytes).digest('hex'),
    operationCount: operations.length,
  };
}

async function writeHashAtomically(digest) {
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

  const { digest, operationCount } = await loadSnapshot();
  if (arguments_[0] === '--write-hash') {
    await writeHashAtomically(digest);
    console.log('Wrote openapi.sha256 atomically.');
    return;
  }

  const recordedHash = await readRequired(hashPath, 'openapi.sha256', 'utf8');
  invariant(
    recordedHash === `${digest}\n`,
    'openapi.sha256 must equal the SHA-256 of the exact openapi/openapi.json bytes',
  );
  console.log(`Snapshot invariants satisfied (${operationCount} operations).`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
