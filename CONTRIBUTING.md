# Contributing

Contract changes must originate in the main VediSMM project. Update and validate
the canonical `docs/openapi.json` there first, then copy its exact bytes into
`openapi/openapi.json` in this repository and regenerate `openapi.sha256` with
`node scripts/check-snapshot.mjs --write-hash`.

Pull requests that edit the snapshot directly or make it diverge from the main
project are rejected. Before proposing a synchronized snapshot, run every
validation command documented in [README.md](README.md).
