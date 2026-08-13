# Changelog

## [1.1.0] - 2026-08-13

- Added five immutable tracking-link lifecycle operations and six privacy-safe
  tracking analytics operations.
- Added the `TrackingSettings` post request/resource schema, explicit tracking scopes,
  idempotent creation, ETag/If-Match concurrency, cursor pagination, and
  privacy-minimized GeoJSON.
- Documented immutable destination/no-update semantics with a machine-readable
  `readOnly` resource field and the dark-rollout `503 feature_disabled`
  response for all 11 tracking operations.

## [1.0.0] - 2026-07-18

- Initial public OpenAPI 3.1 contract with 83 user operations.
