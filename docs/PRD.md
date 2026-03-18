# PRD — India Village Image + Caption Collection (MVP)

## Problem
Vision-language models often understand globally common concepts but fail on **India-specific cultural and geographic context** (e.g., Durga Puja pandals, handpumps, local signage, tools, local transport). We need a scalable way to collect **location-linked images + short descriptions** from across India.

## Goals
- Collect **image + short caption** from contributors across districts/villages.
- Ensure **data integrity**: basic location confirmation, validation nudges, and review workflow.
- Work in **low-connectivity environments** by supporting offline drafts and later syncing.
- Give internal teams an **admin view** to verify quality and monitor coverage.

## Non-goals (MVP)
- Full LGD/official village directory integration.
- Automated model-based quality scoring.
- Multi-reviewer workflows, role-based access control, or secure auth.

## Key assumptions
- Many contributors use **low-end Android phones**, intermittent internet, and may type in **any Indian language**.
- Contributors may have **minimal training**; UX must be simple and forgiving.
- Early MVP can store data **locally** (device / pilot laptop) to validate UX before backend rollout.

## User roles
### Contributors
- Capture/upload photo
- Select/confirm **state + district + village**
- Add short description
- Submit (or save draft offline and sync later)

### Reviewers / Admins
- See **coverage and progress** by state/district
- Filter by location and status
- Review image + caption pairs quickly
- Approve / reject with reason (for later coaching / QA)

## Core flows
### Contributor flow (mobile-first)
1. Open app (mobile web / PWA-ready SPA)
2. Select **State → District**
3. Enter **Village** name
4. Capture photo (camera) or upload from gallery
5. Write caption (nudge for ≥10 chars; guidance text)
6. Save as draft (offline-safe) or Submit now (online)
7. Drafts can be queued later → becomes Pending for Admin review

### Admin flow (verification + coverage)
1. Open Admin dashboard
2. See high-level totals (approved/pending/rejected/drafts)
3. Filter by state/district/status
4. Review an item (image + caption + location)
5. Approve or Reject (requires a reason)

## Edge scenarios & how MVP handles them
- **Weak/no internet**: contributor can always **Save draft** (IndexedDB) and queue later.
- **Very short/missing caption**: form blocks submission and shows guidance; min length enforced.
- **Wrong district**: contributor can re-select state/district before saving; stored with draft.
- **Low-quality/irrelevant images**: admin can reject with reason; reason is stored for QA/coaching.

## MVP feature list (implemented in this repo)
- Contributor screen: location select, camera/gallery upload, caption entry, draft save, submit/queue
- Offline storage: IndexedDB for drafts + image blobs
- Admin dashboard: coverage totals, filters, review queue, approve/reject with reason
- Device-local data reset (for testing pilots)

## Success metrics
- **Coverage**: approved images per district/village vs target (configured; target=1000/village)
- **Data quality**:
  - approval rate
  - top rejection reasons
  - caption length distribution
- **Operational**:
  - draft→queued conversion rate
  - time to review (median)
  - duplicate/near-duplicate rate (future)

## Future roadmap (post-MVP)
- Auth + role-based access (contributors vs reviewers)
- Real backend storage + syncing
- Official district/village directory (LGD) + geofencing / GPS verification
- Automated quality checks (blur, NSFW, duplicates)
- Multilingual UI + voice-to-text captions

