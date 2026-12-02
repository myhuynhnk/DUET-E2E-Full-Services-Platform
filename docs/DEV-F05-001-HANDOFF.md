# DUET-F05-001 developer handoff

Status: developer implementation snapshot; CTO/Founder review and QA retest are pending. This document is not a QA pass.

## Implemented slice

- Per-account like/unlike and bookmark/save, idempotent at the database primary key, returned with current counters.
- Public comment read with exclusive `(created_at,id)` cursor and limit clamped to 1..50. Comment create requires an authenticated session, `X-Duet-Expected-Account-Id`, and UUID `Idempotency-Key`.
- Comment insert is atomic on `(author_id,post_id,idempotency_key)`: `201` for a new row, `200` for the same versioned fingerprint after authorization recheck, `409` for a different payload.
- Share copies `/{video}/{postId}`. `GET /api/posts/{postId}` and direct `/video/{postId}` loading are implemented independently of feed pagination; runtime route/error/cache verification remains pending.

## D2 normalization contract

The service decodes JSON through Jackson, rejects unpaired Java surrogate code units, converts CRLF/CR to LF, rejects C0/C1 controls except TAB/LF, trims only U+0020/TAB/LF (NBSP is retained), counts Unicode code points 1..500, and performs no NFC/NFKC. Fingerprint version is `v1` and includes the version plus normalized UTF-8 body. The frontend does not apply UTF-16 `maxLength`; the backend remains authoritative.

Vectors reviewed against the implementation: `"  a\t\r\n" -> "a"`; NBSP is retained; 500 emoji code points are accepted; 501 are rejected; lone high/low surrogate is rejected; CRLF becomes LF; C0/C1 other than TAB/LF is rejected. Runtime API vector execution requires an isolated seeded environment and was not run against QA.

## Retry and identity assumptions

The browser retains one idempotency key for an unchanged comment payload until the request succeeds; a changed payload gets a new key. A retry must use the same authenticated session and expected-account header. Post-commit response-loss/overlap barriers are QA-only instrumentation and are not included here; those variants remain BLOCKED.

## Verification

- `docker build --tag duet-f05-api backend`: PASS (Maven/JDK 21, no test sources present).
- `docker build --tag duet-f05-web frontend`: PASS (`tsc --noEmit` and Vite production build).
- `git diff --check`: PASS (line-ending warning only).
- Current source/remote head: `23c060df47c0afbc7a9f338b903df30679566c43` (the previously reported `4ffc75c` is its parent).
- No QA 18082/18083 environment, database, fixture, or incident data was accessed or changed.

## Handoff gates

CTO review and Founder merge, DevOps SHA/build verification, and QA testing remain required. Direct detail is implemented but runtime route/reload/error/cache evidence is pending. OAuth provider runtime, retention/delete/moderation, private/block policy, media authorization, and QA-only race instrumentation remain untested or unresolved.

## CTO review reconciliation

- Comment reads are oldest-first with `ORDER BY (created_at,id) ASC`; `after/afterId` is exclusive and the response returns `nextAfter/nextAfterId`.
- The browser stores retry intent with payload and original account id, clears it on identity changes/logout, and sends the expected-account precondition. A changed account cannot reuse the prior account's intent key.
- v2-to-v1 compatibility was assessed by static review of the versioned schema/replay query only; no existing database, volume, QA environment, or fixture was modified. A stored v2 row cannot be replayed as v1 because version is compared with the fingerprint, so the safe decision is no in-place rewrite or migration. Existing v2 data would require an isolated, approved migration fixture before any policy change.

## Direct video detail

`GET /api/posts/{postId}` now resolves one UUID independently of feed pagination and returns the same post/counter DTO. Invalid UUIDs are rejected by request binding; missing/unavailable posts return a generic 404. The `/video/{postId}` client path loads this detail record directly (or shows the existing error/loading state) and does not scan the feed. Current data model exposes posts/media publicly; private/block visibility and media authorization are not implemented or claimed.

OAuth return handling now preserves only a same-origin `/video/{UUID}` path in sessionStorage before an enabled provider redirect, restores it once after callback, and lets the normal detail fetch recheck the post. It does not persist tokens or accept arbitrary external return URLs. Runtime OAuth/provider and media authorization remain untested/configuration-dependent.

## Identity/detail lifecycle reconciliation

Refresh clears the visible feed immediately, tracks a generation token, and ignores late responses from an older refresh. Direct detail has separate loading/error state. Signed-in/session restoration calls refresh again so `/video/{UUID}` is fetched under the current identity; logout invalidates the generation and clears visible post state. These guards are source-level only until QA runs browser identity-switch and stale-response cases.

Latest identity guard follow-up: identity generation is invalidated before login/logout awaits, all refresh, interaction, comment and state responses check identity/generation, and logout refreshes the guest feed after clearing the account. Signed-in always returns to Video after direct video login. Browser runtime verification remains QA work.
