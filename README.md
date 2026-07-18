# VediSMM API Contract

This repository publishes a versioned snapshot of the public VediSMM API v1
contract. It is not the source of truth: contract changes originate in the main
VediSMM project, whose canonical `docs/openapi.json` is copied here without byte
changes. Do not edit `openapi/openapi.json` directly.

The current snapshot version is recorded in `VERSION`. `openapi.sha256` contains
the SHA-256 digest of the exact `openapi/openapi.json` bytes. Verify the version,
operation inventory, server, administrative-path boundary, and digest with:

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
go run github.com/oasdiff/oasdiff@v1.17.0 validate openapi/openapi.json
```

The human API documentation is available at
[vedismm.ru/docs/api](https://vedismm.ru/docs/api). The currently served machine
contract is available at
[vedismm.ru/api/v1/openapi.json](https://vedismm.ru/api/v1/openapi.json).

For repository policy, see [CONTRIBUTING.md](CONTRIBUTING.md) and
[SECURITY.md](SECURITY.md).
