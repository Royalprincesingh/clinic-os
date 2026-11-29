# Billing deployment and verification

The application is not production-verified until the build, integration tests and real browser workflows pass. Keep the old data and dependencies until this is confirmed.

## Run locally
From a clean, merged repository: `npm ci`, `npm run lint`, `npm run build`, `npm test`, `npm run dev`. Use a separate test MongoDB replica set, not the live database. Verify every sidebar route, patient registration, clinic/pharmacy invoices, partial/split payments, old dues, advance adjustment, refund/credit note, PDF print, settings persistence, user authorization, reports and expenses. Compare actual database records and financial totals. Check npm audit and fix compatible dependency updates without force.

## WhatsApp provider
Disabled by default. Set the following variables in the protected backend runtime environment (never commit secrets):
- CLINIC_WHATSAPP_ENABLED=yes
- CLINIC_WHATSAPP_TENANT_ID (exact authenticated clinic ID)
- WHATSAPP_GRAPH_VERSION (supported Meta Graph version, e.g. format vNN.N)
- WHATSAPP_PHONE_NUMBER_ID
- WHATSAPP_ACCESS_TOKEN
- WHATSAPP_INVOICE_TEMPLATE
- WHATSAPP_TEMPLATE_LANGUAGE

Use an approved utility template with a document header and no variable body parameters. Verify the provider terms and patient consent before transmitting personal invoice data. The application records a single attempt per invoice and distinguishes accepted from failed/unknown; no verified delivery webhook is implemented. Test only with an opted-in test recipient. Do not resend an uncertain attempt without reviewing provider records. Manual sharing remains available.

## Backups
Use the existing backup.mjs script and the new scheduled-backup.mjs wrapper. Set CLINIC_BACKUP_DIRECTORY to an owner-only directory, CLINIC_BACKUP_MONGODB_URI, CLINIC_BACKUP_DB and CLINIC_BACKUP_KEY_HEX via a protected environment. Retain the key separately. The wrapper requires CLINIC_BACKUP_QUIESCED=yes; only set it in an operator-managed maintenance job after all writers have been stopped. Schedule that maintenance job using the host cron/systemd timer, call `node backend/scripts/scheduled-backup.mjs`, then restore normal service even if backup fails. Do not schedule the bare wrapper on an actively writable database. Verify encrypted archive authenticity and perform `restore-test` against a new isolated local database as documented by backup.mjs. Check document counts and test application workflows. No live restore, retention deletion, or host scheduler installation has been performed.

## Release gates
- No schema migration or legacy model cleanup without a verified backup and compatibility audit.
- A5 physical printer test, GST/credit-note and restricted-medicine statutory requirements must be reviewed.
- UPI payment links are not gateway confirmation. Staff verifies actual payments.
- Existing user sessions should sign in again after changes to permissions.
- Do not label CI/source code checks as production verification.
