# VediSMM API Contract

[Русская версия](README.ru.md)

VediSMM publishes a versioned snapshot of the public API v1. The canonical
docs/openapi.json comes from the website repository. The public snapshot
preserves those bytes, and the checksum identifies that exact version.

Use `vk_photo_layout` with `grid` or `carousel` for VK community posts
with two to ten photos and no video. Omit the field on PATCH to keep the
saved choice. Read `options.vk_photo_layout` on the post and check
`vk_photo_layout` in the preflight response before confirming publication.

Version 1.9.0 includes calendar readiness, CSV preview and commit, recovery of
confirmed missed copies, and the current project, story and tracking contracts.
Use the calendar before a scheduled deadline and advance a CSV plan only after
a successful preview. Recover only a destination the platform recorded as
skipped.

The snapshot version is recorded in `VERSION`. `openapi.sha256` contains the
SHA-256 digest of the exact versioned `openapi/openapi.json` bytes. Verify the
version, operation inventory, server, administrative-path boundary, and digest
with:

```sh
npm run check
```

## Validation

Use Node.js 22.12.0 or newer (and earlier than Node.js 25), plus Go 1.26 or
newer. An earlier Go installation also works when `GOTOOLCHAIN=auto` can select
and download Go 1.26 or newer:

```sh
npm ci --ignore-scripts
npm run check
npm run lint
```

The human API documentation is available at
[vedismm.ru/docs/api](https://vedismm.ru/docs/api). The currently served machine
contract is available at
[vedismm.ru/api/v1/openapi.json](https://vedismm.ru/api/v1/openapi.json).

For repository policy, see [CONTRIBUTING.md](CONTRIBUTING.md) and
[SECURITY.md](SECURITY.md).
