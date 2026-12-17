# VediSMM API Contract

[Русская версия](README.ru.md)

VediSMM publishes a versioned snapshot of the public API v1. The canonical
docs/openapi.json comes from the website repository. The public snapshot
preserves those bytes, and the checksum identifies that exact version.

Use `vk_photo_layout` with `grid` or `carousel` for VK community posts
with two to ten photos and no video. Omit the field on PATCH to keep the
saved choice. Read `options.vk_photo_layout` on the post and check
`vk_photo_layout` in the preflight response before confirming publication.

Version 1.13.0 includes calendar readiness, CSV preview and commit, recovery of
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

## Share a VK community post to stories

Send `{"account_ids":[42],"content":"News","vk_story":true}` to `POST /posts/constraints` before creating a draft. Replace 42 with a connected VK community account ID. The same optional top-level boolean works for creating or updating a post and for plugin drafts. It defaults to false. On PATCH, omit it to preserve the choice or send false to clear it. Review `options.vk_story` on a post and `vk_story` in preflight before confirming.

After each successful community wall post, a separate story links to that post. It uses the first photo or MP4 attachment, or a text card if there is no media. This includes scheduled posts. Check the story separately if it fails. Do not republish the wall post. Personal pages and standalone stories are excluded.

Use `comments_disabled_for` with `["vk","ok"]` to close comments on selected networks. Omit the first comment there. For a VK carousel, `vk_photo_crops` takes one rectangle per selected photo, for example `[{"media_id":31,"x":0,"y":0,"width":10000,"height":8000}]`. Coordinates start at the top left, in ten-thousandths of each original dimension. Send [] on PATCH to reset either list.

[All 117 operations, parameters, permissions and responses](https://vedismm.ru/docs/api) include VK post analytics and mobile activity, comments, thread details and replies.

## VK community message button

Send `"vk_message_button": true` at the top level of a constraint check or draft request. Connect a community via VK ID, enable its messages and attach 1–10 photos without video. The button opens the chat of the publishing community. Check `options.vk_message_button` in the post response and `vk_message_button` at preflight. Omit the field on PATCH to keep the choice or send `false` to disable it. Obtain fresh approval after changes.
