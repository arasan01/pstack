---
name: principle-migrate-callers-then-delete-legacy-apis
description: "Apply when introducing a new internal API while old callers still exist. Migrate callers and delete the old API in the same wave instead of preserving compatibility layers."
hide: true
---

# Migrate Callers Then Delete Legacy APIs

Use a single cutover when you can update every consumer together. Check consumers beyond direct calls, including re-exports, configuration, and generated clients. An internal API used by independently deployed versions may still have a compatibility contract.

Migrate the callers and delete the old API, aliases, and forwarding wrappers in the same change. Update tests for the new contract. Delete tests that protect only the old implementation. Verify that consumers work without the old entry point.

If an older consumer must still work, identify the compatibility requirement and agree on a migration plan before removing the API.
