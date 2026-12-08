# Legacy Firebase Functions source

This directory is retained only as a migration reference. Apticode does not deploy it: `firebase.json` intentionally contains Firestore configuration only.

The project uses `../worker` (Cloudflare Workers + Firebase Auth token verification + Firestore REST) so it remains compatible with Firebase Spark and does not require Firebase Blaze or Cloud Functions.
