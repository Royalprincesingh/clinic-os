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

## Operational accounting release notes

The Accounting workspace at `/clinic/accounts` exposes branch-scoped source-derived double-entry reports and Excel export. It reads a MongoDB snapshot and reconciles patient receivables and advance balances; it does not write accounting entries back to the old journal collections. It is available to the clinic owner and accountant, subject to their effective permissions. Non-cash payments are mapped to settlement clearing, not assumed bank deposits. Refunds reopen patient receivables under the current billing workflow. An advance receipt appears once, as an asset receipt and a liability. Unmatched source records produce visible exceptions, not balancing plug entries.

This is an operational ledger, **not a complete statutory general ledger**. Opening balances, existing journal migration, supplier liabilities, inventory costs, unpaid expenses, bank settlements and manual vouchers still require a separately reviewed accounting migration and accounting policy. The old Phase 7 test suite remains a release gap for those legacy features; do not claim those tests pass. Do not re-enable the legacy accounting router merely to remove HTTP 404s: its journal schema conflicts with the billing journal schema and the old postings are not reconciled to the current source records.

## Production rollout checklist

The following is an operator checklist, not an automatic deployment. Confirm the actual production hostname, SSH access, repository checkout, service manager, current release, and verified encrypted backup first.

1. On staging, check out the approved commit; use Node 22 and install dependencies with `npm ci`. Keep the existing secrets and MongoDB database configuration separate from Git.
2. Run `npm run lint`, `npm run build`, and the applicable isolated integration and browser tests. The 52 targeted monetary, policy and operational-ledger regression tests must pass. Do not silently skip a failing legacy test when assessing full accounting scope.
3. Verify that MongoDB is a writable replica set, Redis is available, and the authenticated application can generate PDFs using its installed Chromium executable. Confirm that the production reverse proxy terminates HTTPS and preserves the correct host and forwarding headers.
4. Run the operational ledger against a snapshot or restored copy of the production data and review every exception. No database migration is authorized merely by deploying the source-derived ledger.
5. After backup and a planned change window, deploy the reviewed build using the existing service manager. Verify `/health/ready`, login, a test branch billing transaction, date-wise ledger, Excel export, authorization and PDF generation. Roll back to the previous release if any gate fails.
6. Physical A5 acceptance: configure the actual printer, load A5 stock, print a clearly labelled dummy invoice at 100% scale, verify readable amounts/QR (if applicable), margins, page size and no clipping. Reprint and check that invoice count does not increase. No printer was configured on the development Mac during this audit, so PDF generation is verified but physical printing is not.
