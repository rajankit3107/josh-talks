# India Image Collection (MVP)

Offline-first platform prototype to collect **images + short descriptions** across India and enable an internal **admin verification** workflow.

## What’s included
- **Contributor flow**: select state/district + enter village → capture/upload photo → write caption → save draft offline → queue/submit for review
- **Offline drafts/queue**: stored in **IndexedDB** (images stored as Blobs)
- **Admin dashboard**: coverage totals + filters + review queue + approve/reject (with rejection reason)
- **Product docs**: `docs/PRD.md` and `docs/WIREFRAMES.md`

## Run locally

```bash
npm install
npm run dev
```

## Routes
- `/`: Home
- `/contribute`: Contributor flow
- `/admin`: Admin dashboard (verification + coverage)

## Notes
- This MVP stores everything **locally on the device** (no backend). It’s designed to validate UX and workflow before adding auth + server sync.
- Location selection uses a small seed list in `src/data/locations.seed.ts` and is meant to be replaced by an official India directory later.
