# Changelog

## [1.17.1] - 2026-12-23

- Sync OpenAPI 1.17.1 and document VK community key verification, scoped drafts and workspace rate limits.

## [1.17.0] - 2026-12-20

- Add getAnalyticsAudienceReport for per-network and per-account audience totals, changes and history (analytics:read, OpenAPI 1.17.0).

## [1.15.0] - 2026-12-19

- Document per-user integration limits, HTTP 429 and retry timing, and include the community token schema from 1.14.0.

## [1.13.0] - 2026-12-17

- Support the opt-in VK community message button via `vk_message_button` in OpenAPI 1.13.0.

## [1.12.0] - 2026-12-16

- Support optional linked VK community stories, comment controls and carousel photo crops.
- Sync all 117 OpenAPI 1.12.0 operations including VK analytics and four mobile endpoints.

## [1.9.0] - 2026-12-15

- Add optional `vk_photo_layout` to post creation, updates, constraints and plugin drafts.
- Return the saved layout in post options and publication preflight. Grid selection is bound to the approval snapshot.

## [1.8.0] - 2026-12-07

- Added agency client management operations with account-specific scopes.
- Exposed the account type in registration and profile data.

## [1.7.0] - 2026-12-06

- Choose photos or document attachments for the first VK wall-post comment.
- Verify photo and document upload permissions per VK connection using the accounts endpoint.
- Include the chosen delivery mode in first-comment approval snapshots.

## [1.6.0] - 2026-12-06

- Add first-comment photos for VK wall publications to draft and constraint requests.
- Include comment image IDs and their media-library SHA-256 in the publication approval snapshot.
- Advertise first-comment photo support in network capabilities.

## [1.5.0] - 2026-12-03

- Sync the public contract with the canonical website OpenAPI.
- Add calendar readiness, atomic CSV preview and commit, and recovery of a confirmed skipped destination.
- Include the previously shipped account, project, story, and agent publication contracts.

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
