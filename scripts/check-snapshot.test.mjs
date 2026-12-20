import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

import { checkSnapshot } from './check-snapshot.mjs';

const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const canonicalHash = (await readFile(resolve(sourceRoot, 'openapi.sha256'), 'utf8')).trim();

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function createRepository(t) {
  const root = await mkdtemp(resolve(tmpdir(), 'vedismm-api-contract-test-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  await mkdir(resolve(root, 'openapi'), { recursive: true });
  await mkdir(resolve(root, 'scripts'), { recursive: true });
  await Promise.all([
    copyFile(resolve(sourceRoot, 'VERSION'), resolve(root, 'VERSION')),
    copyFile(resolve(sourceRoot, 'openapi.sha256'), resolve(root, 'openapi.sha256')),
    copyFile(resolve(sourceRoot, 'openapi/openapi.json'), resolve(root, 'openapi/openapi.json')),
    copyFile(resolve(sourceRoot, 'scripts/check-snapshot.mjs'), resolve(root, 'scripts/check-snapshot.mjs')),
  ]);
  return root;
}

async function writeSnapshot(root, bytes) {
  await writeFile(resolve(root, 'openapi/openapi.json'), bytes);
  await writeFile(resolve(root, 'openapi.sha256'), `${sha256(bytes)}\n`, 'utf8');
}

async function mutateDocument(root, mutate) {
  const snapshotPath = resolve(root, 'openapi/openapi.json');
  const document = JSON.parse(await readFile(snapshotPath, 'utf8'));
  mutate(document);
  await writeSnapshot(root, Buffer.from(`${JSON.stringify(document)}\n`, 'utf8'));
}

function firstTwoOperations(document) {
  const operations = [];
  for (const pathItem of Object.values(document.paths)) {
    for (const method of ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']) {
      if (pathItem[method]) operations.push(pathItem[method]);
      if (operations.length === 2) return operations;
    }
  }
  throw new Error('canonical fixture must contain at least two operations');
}

function renameFirstPath(document, replacement) {
  const [original] = Object.keys(document.paths);
  document.paths[replacement] = document.paths[original];
  delete document.paths[original];
}

async function repositoryBytes(root) {
  const files = ['VERSION', 'openapi.sha256', 'openapi/openapi.json'];
  return Promise.all(files.map(async (file) => [file, await readFile(resolve(root, file))]));
}

test('accepts the canonical snapshot and returns its exact metadata', async (t) => {
  const root = await createRepository(t);

  assert.deepEqual(await checkSnapshot(root), {
    version: '1.16.0',
    sha256: canonicalHash,
    operationCount: 118,
  });
});

test('VK photo layout is optional on input and included on posts and publication preflight', async () => {
  const spec = JSON.parse(await readFile(resolve(sourceRoot, 'openapi/openapi.json'), 'utf8'));
  const { schemas } = spec.components;
  const layout = { $ref: '#/components/schemas/VkPhotoLayout' };
  assert.deepEqual(schemas.VkPhotoLayout.enum, ['carousel', 'grid']);

  for (const [path, method] of [
    ['/posts', 'post'],
    ['/posts/{id}', 'patch'],
    ['/posts/constraints', 'post'],
    ['/plugin-publications/drafts', 'post'],
  ]) {
    const body = spec.paths[path][method].requestBody.content['application/json'].schema;
    const request = schemas[body.$ref.split('/').pop()];
    assert.equal(schemas.VkStory.type, 'boolean');
    assert.equal(request.properties.vk_story.$ref, '#/components/schemas/VkStory');
    assert.ok(!request.required?.includes('vk_story'));
    assert.deepEqual(request.properties.vk_photo_layout, layout, path);
    assert.ok(!request.required?.includes('vk_photo_layout'), path);
  }
  for (const response of [schemas.Post.properties.options, schemas.PublicationPreflight]) {
    assert.ok(response.required.includes('vk_story'));
    assert.equal(response.properties.vk_story.$ref, '#/components/schemas/VkStory');
    assert.deepEqual(response.properties.vk_photo_layout, layout);
    assert.ok(response.required.includes('vk_photo_layout'));
  }
});

test('the canonical snapshot exposes the tracking links contract', async () => {
  const spec = JSON.parse(await readFile(resolve(sourceRoot, 'openapi/openapi.json'), 'utf8'));

  assert.equal(spec.paths['/tracking-links'].post['x-required-scopes'][0], 'tracking:write');
  assert.equal(spec.paths['/tracking-analytics/geo'].get['x-required-scopes'][0], 'tracking:read');
  assert.equal(spec.components.schemas.TrackingSettings.properties.shorten_links.default, false);
  assert.equal(spec.components.schemas.TrackingLink.properties.destination_url.readOnly, true);

  const trackingOperations = Object.entries(spec.paths)
    .filter(([path]) => path.startsWith('/tracking-'))
    .flatMap(([, pathItem]) => Object.entries(pathItem))
    .filter(([method]) => ['get', 'post'].includes(method));
  assert.equal(trackingOperations.length, 11);
  for (const [, operation] of trackingOperations) {
    assert.equal(operation.responses['503'].$ref, '#/components/responses/ServiceUnavailable');
  }
  assert.match(spec.components.responses.ServiceUnavailable.description, /feature_disabled/);
});

test('CI uses an OpenAPI 3.1 validator that accepts boolean schemas', async () => {
  const workflow = await readFile(resolve(sourceRoot, '.github/workflows/ci.yml'), 'utf8');

  assert.match(workflow, /run: npm run lint/);
  assert.doesNotMatch(workflow, /oasdiff.*validate/);
});

test('publishes the readiness, CSV, and selected target recovery operations with exact scopes', async () => {
  const spec = JSON.parse(await readFile(resolve(sourceRoot, 'openapi/openapi.json'), 'utf8'));

  for (const [path, method, scopes, outcome] of [
    ['/calendar/readiness', 'get', ['calendar:read'], 200],
    ['/calendar/import/preview', 'post', ['posts:read'], 200],
    ['/calendar/import/commit', 'post', ['posts:write', 'posts:publish'], 201],
    ['/posts/{id}/recover', 'post', ['posts:publish'], 202],
  ]) {
    const operation = spec.paths[path][method];
    assert.deepEqual(operation['x-required-scopes'], scopes);
    assert.ok(operation.responses[outcome], 'The documented success outcome must exist');
    assert.ok(operation.responses['422'], 'The operation documents its invalid input boundary');
  }
  assert.ok(spec.paths['/calendar/import/commit'].post.responses['409']);
  assert.ok(spec.paths['/posts/{id}/recover'].post.responses['409']);
  assert.ok(spec.paths['/posts/{id}/recover'].post.responses['412']);
});

test('rejects a one-byte snapshot change when the recorded hash is unchanged', async (t) => {
  const root = await createRepository(t);
  const snapshotPath = resolve(root, 'openapi/openapi.json');
  const bytes = await readFile(snapshotPath);
  const marker = Buffer.from('VediSMM API', 'utf8');
  const offset = bytes.indexOf(marker);
  assert.notEqual(offset, -1, 'canonical title marker must exist');
  bytes[offset] = bytes[offset] === 0x56 ? 0x57 : 0x56;
  await writeFile(snapshotPath, bytes);

  await assert.rejects(() => checkSnapshot(root), /snapshot SHA-256 mismatch/);
});

test('rejects duplicate operationId values', async (t) => {
  const root = await createRepository(t);
  await mutateDocument(root, (document) => {
    const [first, second] = firstTwoOperations(document);
    second.operationId = first.operationId;
  });

  await assert.rejects(() => checkSnapshot(root), /operationId values must be unique/);
});

for (const forbiddenPath of ['/admin', '/admin/users']) {
  test(`rejects the administrative path boundary ${forbiddenPath}`, async (t) => {
    const root = await createRepository(t);
    await mutateDocument(root, (document) => renameFirstPath(document, forbiddenPath));

    await assert.rejects(() => checkSnapshot(root), /no path may equal \/admin or begin with \/admin\//);
  });
}

test('does not reject an unrelated /administrator path', async (t) => {
  const root = await createRepository(t);
  await mutateDocument(root, (document) => renameFirstPath(document, '/administrator'));

  assert.equal((await checkSnapshot(root)).operationCount, 118);
});

for (const [name, value, expected] of [
  ['null root', null, /root must be an object/],
  ['array root', [], /root must be an object/],
  ['null info', { info: null }, /openapi\.info must be an object/],
  ['array info', { info: [] }, /openapi\.info must be an object/],
]) {
  test(`rejects ${name} with a shape-specific diagnostic`, async (t) => {
    const root = await createRepository(t);
    await writeSnapshot(root, Buffer.from(`${JSON.stringify(value)}\n`, 'utf8'));

    await assert.rejects(() => checkSnapshot(root), expected);
  });
}

test('rejects malformed JSON with a JSON-specific diagnostic', async (t) => {
  const root = await createRepository(t);
  await writeSnapshot(root, Buffer.from('{"info":\n', 'utf8'));

  await assert.rejects(() => checkSnapshot(root), /openapi\/openapi\.json must be valid JSON/);
});

test('rejects invalid UTF-8 before parsing JSON', async (t) => {
  const root = await createRepository(t);
  await writeSnapshot(root, Buffer.from([0x7b, 0x22, 0x78, 0x22, 0x3a, 0xc3, 0x28, 0x7d]));

  await assert.rejects(() => checkSnapshot(root), /openapi\/openapi\.json must be valid UTF-8/);
});

for (const [name, contents] of [
  ['missing trailing LF', canonicalHash],
  ['CRLF ending', `${canonicalHash}\r\n`],
  ['extra trailing LF', `${canonicalHash}\n\n`],
  ['uppercase hexadecimal', `${canonicalHash.toUpperCase()}\n`],
  ['non-hexadecimal text', `${'g'.repeat(64)}\n`],
]) {
  test(`rejects an openapi.sha256 file with ${name}`, async (t) => {
    const root = await createRepository(t);
    await writeFile(resolve(root, 'openapi.sha256'), contents, 'utf8');

    await assert.rejects(
      () => checkSnapshot(root),
      /openapi\.sha256 must contain exactly 64 lowercase hexadecimal characters followed by one LF newline/,
    );
  });
}

for (const [name, contents] of [
  ['missing trailing LF', '1.16.0'],
  ['CRLF ending', '1.16.0\r\n'],
  ['extra trailing LF', '1.16.0\n\n'],
]) {
  test(`rejects a VERSION file with ${name}`, async (t) => {
    const root = await createRepository(t);
    await writeFile(resolve(root, 'VERSION'), contents, 'utf8');

    await assert.rejects(
      () => checkSnapshot(root),
      /VERSION must equal openapi\.info\.version followed by one LF newline/,
    );
  });
}

test('normal checking is read-only', async (t) => {
  const root = await createRepository(t);
  const before = await repositoryBytes(root);

  await checkSnapshot(root);

  const after = await repositoryBytes(root);
  assert.deepEqual(after, before);
  assert.deepEqual((await readdir(root)).sort(), ['VERSION', 'openapi', 'openapi.sha256', 'scripts']);
  assert.deepEqual((await readdir(resolve(root, 'openapi'))).sort(), ['openapi.json']);
});

for (const [name, path, contents] of [
  ['VERSION', 'VERSION', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('1.16.0\n')])],
  [
    'openapi/openapi.json',
    'openapi/openapi.json',
    Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      await readFile(resolve(sourceRoot, 'openapi/openapi.json')),
    ]),
  ],
]) {
  test(`rejects a UTF-8 BOM in ${name}`, async (t) => {
    const root = await createRepository(t);
    await writeFile(resolve(root, path), contents);

    await assert.rejects(() => checkSnapshot(root), new RegExp(`${name.replaceAll('/', '\\/')} must not begin with UTF-8 BOM`));
  });
}

test('importing the checker has no CLI output or exit side effect', () => {
  const checkerUrl = pathToFileURL(resolve(sourceRoot, 'scripts/check-snapshot.mjs')).href;
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '--eval', `await import(${JSON.stringify(checkerUrl)})`],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
});

test('importing the checker ignores a nonexistent process entrypoint', () => {
  const checkerUrl = pathToFileURL(resolve(sourceRoot, 'scripts/check-snapshot.mjs')).href;
  const missingEntrypoint = resolve(tmpdir(), `missing-checker-entrypoint-${process.pid}.mjs`);
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `process.argv[1] = ${JSON.stringify(missingEntrypoint)}; await import(${JSON.stringify(checkerUrl)})`,
    ],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
});

test('the direct CLI maps invariant errors to stderr and exit code 1', async (t) => {
  const root = await createRepository(t);
  const snapshotPath = resolve(root, 'openapi/openapi.json');
  const bytes = await readFile(snapshotPath);
  bytes[bytes.indexOf(Buffer.from('VediSMM API', 'utf8'))] = 0x57;
  await writeFile(snapshotPath, bytes);

  const result = spawnSync(process.execPath, [resolve(root, 'scripts/check-snapshot.mjs')], {
    encoding: 'utf8',
  });

  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /snapshot SHA-256 mismatch/);
});

test('the direct CLI rejects unexpected arguments on stderr with exit code 1', async (t) => {
  const root = await createRepository(t);

  const result = spawnSync(
    process.execPath,
    [resolve(root, 'scripts/check-snapshot.mjs'), '--unexpected'],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /arguments must be empty or exactly --write-hash/);
});

test('--write-hash is the only mutation and writes a checkable LF-terminated digest', async (t) => {
  const root = await createRepository(t);
  const snapshotPath = resolve(root, 'openapi/openapi.json');
  const snapshotBytes = await readFile(snapshotPath);
  const markerOffset = snapshotBytes.indexOf(Buffer.from('VediSMM API', 'utf8'));
  snapshotBytes[markerOffset] = 0x57;
  await writeFile(snapshotPath, snapshotBytes);
  const versionBefore = await readFile(resolve(root, 'VERSION'));

  const result = spawnSync(
    process.execPath,
    [resolve(root, 'scripts/check-snapshot.mjs'), '--write-hash'],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(
    await readFile(resolve(root, 'openapi.sha256'), 'utf8'),
    `${sha256(snapshotBytes)}\n`,
  );
  assert.deepEqual(await readFile(snapshotPath), snapshotBytes);
  assert.deepEqual(await readFile(resolve(root, 'VERSION')), versionBefore);
  assert.deepEqual((await readdir(root)).sort(), ['VERSION', 'openapi', 'openapi.sha256', 'scripts']);
  assert.deepEqual(await checkSnapshot(root), {
    version: '1.16.0',
    sha256: sha256(snapshotBytes),
    operationCount: 118,
  });
});
