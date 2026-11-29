# Implementation Plan — Clinic OS Phase 5: Pharmacy, Inventory, Purchase & Supplier Management

## Overview

Extend the existing Clinic OS Phase 4 backend and frontend to implement a complete pharmacy management system covering medicine master, inventory, batch management, purchasing, supplier management, pharmacy POS, prescription-based dispensing, FEFO allocation, stock reservations, customer returns, purchase returns, stock transfers, adjustments, audits, expiry management, damaged stock, barcode management, supplier payments, pharmacy accounting, profit calculation, reports, notifications, settings, and role-based permissions. All work extends the existing `apps/api/src/modules/{pharmacy,inventory,purchases,suppliers}` modules and `apps/clinic-web/src/pages/pharmacy/` pages, standardizing on `tenantId` + `branchId` tenant scoping, integer paise monetary arithmetic, and the existing RBAC/permission infrastructure. Core frontend pages (Dashboard, Medicine Master, POS) are built as full-featured React applications; secondary pages continue using the `ModuleWorkspacePage` stub pattern.

## Types

### Type System Changes (packages/shared-types/src/index.ts)

Add exported enums: PHARMACY_DOSAGE_FORMS, PHARMACY_REGULATORY_SCHEDULES, BATCH_STATUSES, STOCK_MOVEMENT_TYPES, PURCHASE_ORDER_STATUSES, GOODS_RECEIPT_STATUSES, STOCK_TRANSFER_STATUSES, DISPENSING_STATUSES. Each exports a TypeScript type derived from the const array.

### Backend Mongoose Model Interfaces

All models use tenantId + branchId (standardized), createdBy/updatedBy, createdAt/updatedAt timestamps, and status field.

**Medicine** (extend existing IMedicine in inventory/model.ts): Add barcodes: string[], hsnCode, taxCategory, prescriptionRequired, regulatorySchedule, storageInstructions, minStock, maxStock, reorderLevel, description, photoUrl, isActive, dosageForm, manufacturerId, categoryId, brandName, genericName, strength, strengthUnit, baseUnitId, purchaseUnitId, sellingUnitId, unitConversion (map of unit -> factor).

**MedicineBatch** (extend existing IMedicineBatch): Add batchNumber, manufacturingDate, expiryDate, receivedQuantity, freeQuantity, availableQuantity, reservedQuantity, damagedQuantity, quarantinedQuantity, expiredQuantity, purchaseRate, mrp, sellingRate, supplierId, purchaseReference, branchId, storageLocation, status (BatchStatus).

**InventoryBalance** (extend existing): Add reservedBaseQuantity, availableBaseQuantity (computed), reorderLevel, stockStatus.

**StockReservation** (new): tenantId, branchId, medicineId, batchId, quantity, baseQuantity, reservedBy, reservedAt, expiresAt, releasedAt, releaseReason, referenceType, referenceId, status ('active' | 'released' | 'expired' | 'converted').

**StockAdjustment** (new): tenantId, branchId, adjustmentNumber, medicineId, batchId, adjustmentType, currentStock, adjustmentQuantity, expectedNewStock, reason, attachmentUrl, requestedBy, approvedBy, approvedAt, status ('pending' | 'approved' | 'rejected' | 'posted'), journalEntryId.

**StockTransfer** (new): tenantId, sourceBranchId, destinationBranchId, transferNumber, status, items: StockTransferItem[], requestedBy, approvedBy, dispatchedBy, receivedBy, notes.

**StockTransferItem** (embedded): medicineId, batchId, expiryDate, requestedQuantity, approvedQuantity, dispatchedQuantity, receivedQuantity, damagedMissingQuantity, unitCostPaise.

**StockAudit** (new): tenantId, branchId, auditNumber, auditType ('full' | 'partial' | 'batch_wise'), status ('draft' | 'counting' | 'discrepancy_review' | 'approved' | 'finalized'), snapshotDate, items: StockAuditItem[], countedBy, verifiedBy, approvedBy, approvedAt.

**StockAuditItem** (embedded): medicineId, batchId, expectedQuantity, actualQuantity, difference, costImpactPaise, reason, countedBy, countedAt.

**DamagedStock** (new): tenantId, branchId, medicineId, batchId, quantity, damageReason, supportingDocuments, supplierId, recordedBy, quarantineLocation, disposition, status, approvedBy.

**StockQuarantine** (new): tenantId, branchId, medicineId, batchId, quantity, quarantineReason, quarantinedBy, releasedBy, releasedAt, releaseReason, status ('quarantined' | 'released' | 'disposed' | 'returned_to_supplier').

**ProductRecall** (new): tenantId, branchId, recallNumber, medicineId, batchId, recallType, reason, quantityRecalled, quantitySold, affectedSales, status, customerNotificationRequired, customerNotifiedAt.

**OpeningStock** (new): tenantId, branchId, medicineId, batchNumber, expiryDate, quantity, unit, purchaseCostPaise, mrpPaise, sellingPricePaise, storageLocation, reference, notes, status ('draft' | 'finalized'), journalEntryId, createdBy, finalizedBy, finalizedAt.

**GoodsReceipt** (extend existing): Add deliveryChallan, acceptedQuantity, rejectedQuantity, storageCondition, receivingEmployee, status (GoodsReceiptStatus), linkedPurchaseInvoiceId.

**Purchase** (extend existing): Add supplierInvoiceNumber, internalPurchaseNumber, goodsReceiptReference, paymentTerms, dueDate, shippingCharges, otherCharges, roundOffPaise, grandTotalPaise, paidAmountPaise, pendingAmountPaise, paymentStatus, approvalStatus.

**PurchaseReturn** (extend existing): Add returnNumber, debitNoteId, creditAdjustmentPaise, supplierAcknowledgement, status ('draft' | 'pending_approval' | 'approved' | 'dispatched' | 'acknowledged' | 'credit_pending' | 'settled' | 'cancelled').

**SupplierPayment** (extend existing): Add paymentNumber, allocations, outstandingBalancePaise, ageingBucket.

**PharmacySale** (extend existing): Add walkInName, walkInMobile, invoiceId, dispensingRecordId, stockMovementIds, accountingReferenceId, idempotencyKey, version.

**PharmacySaleItem** (extend existing): Add unitConversionFactor, costBasisPaise, cogsPaise, grossProfitPaise.

**PharmacyReturn** (extend existing): Add returnNumber, disposition ('quarantine' | 'damaged' | 'supplier_return' | 'saleable' | 'disposal'), inspectionNotes, inspectedBy.

**DispensingRecord** (new): tenantId, branchId, prescriptionId, patientId, doctorId, dispensingNumber, status, items: DispensingItem[], dispensedBy, dispensedAt.

**DispensingItem** (embedded): medicineId, batchId, prescribedQuantity, dispensedQuantity, baseQuantity, unit, unitPricePaise, lineTotalPaise.

**PharmacySettings** (new): tenantId, branchId, pharmacyEnabled, pharmacyName, drugLicenseNumber, gstin, defaultBranch, medicineNumbering, purchaseNumbering, salesNumbering, batchTracking, fefoAllocation, barcodeConfig, reorderThresholds, expiryAlertIntervals, discountLimits, returnPolicy, stockAdjustmentApprovalLimit, purchaseApprovalLimit, supplierPaymentApproval, stockTransferApproval, inventoryValuationMethod, a5PrintSettings, paymentMethods, notificationPreferences.

**PharmacyAlert** (new): tenantId, branchId, alertType, entityType, entityId, message, severity, status, recipientRoleIds, readBy, createdAt, resolvedAt.

## Files

### New Backend Files

| Path | Purpose |
|------|---------|
| apps/api/src/modules/pharmacy/dispensing.service.ts | Prescription dispensing logic, FEFO batch allocation, stock reservation |
| apps/api/src/modules/pharmacy/sales.service.ts | Pharmacy sale creation, validation, finalization, transactional integrity |
| apps/api/src/modules/pharmacy/returns.service.ts | Customer return processing, quarantine, refund/credit note integration |
| apps/api/src/modules/pharmacy/settings.service.ts | Pharmacy settings CRUD |
| apps/api/src/modules/pharmacy/alerts.service.ts | Pharmacy alert creation, retrieval, acknowledgment |
| apps/api/src/modules/pharmacy/accounting.service.ts | Journal entry posting for pharmacy transactions |
| apps/api/src/modules/pharmacy/profit.service.ts | Gross profit, COGS calculation |
| apps/api/src/modules/pharmacy/reports.service.ts | Pharmacy reports (sales, purchases, inventory, profit) |
| apps/api/src/modules/inventory/batches.service.ts | Batch management, FEFO selection, batch status transitions |
| apps/api/src/modules/inventory/stock-movements.service.ts | Stock movement ledger, reservations, concurrency control |
| apps/api/src/modules/inventory/stock-adjustments.service.ts | Stock adjustment workflow |
| apps/api/src/modules/inventory/stock-transfers.service.ts | Inter-branch stock transfer lifecycle |
| apps/api/src/modules/inventory/stock-audits.service.ts | Physical stock audit workflow |
| apps/api/src/modules/inventory/expiry.service.ts | Expiry management, classification, alerts |
| apps/api/src/modules/inventory/damaged-stock.service.ts | Damaged stock and recall handling |
| apps/api/src/modules/inventory/opening-stock.service.ts | Opening stock entry and finalization |
| apps/api/src/modules/inventory/barcode.service.ts | Barcode management and lookup |
| apps/api/src/modules/purchases/goods-receipts.service.ts | Goods receipt workflow, inspection, acceptance |
| apps/api/src/modules/purchases/purchase-invoices.service.ts | Purchase invoice creation, finalization, duplicate prevention |
| apps/api/src/modules/purchases/purchase-returns.service.ts | Purchase return to supplier, credit adjustment |
| apps/api/src/modules/suppliers/supplier-payments.service.ts | Supplier payment allocation, ledger, ageing |
| apps/api/src/modules/suppliers/supplier-ledger.service.ts | Supplier balance calculation, ageing buckets |
| apps/api/src/modules/pharmacy/seeds.ts | Seed data for units, dosage forms, tax categories |
| apps/api/src/migrations/001_pharmacy_indexes.ts | Database migration for indexes |

### Modified Backend Files

| Path | Changes |
|------|---------|
| apps/api/src/modules/pharmacy/model.ts | Standardize to tenantId+branchId, add missing fields, fix schema inconsistencies |
| apps/api/src/modules/pharmacy/service.ts | Extend with transactional sale creation, inventory deduction, idempotency |
| apps/api/src/modules/inventory/model.ts | Standardize to tenantId+branchId, add batch status, reserved quantities |
| apps/api/src/modules/inventory/service.ts | Extend with batch operations, FEFO, stock reservations |
| apps/api/src/modules/purchases/model.ts | Standardize to tenantId+branchId, add purchase invoice fields |
| apps/api/src/modules/purchases/service.ts | Extend with goods receipt, purchase invoice, purchase return workflows |
| apps/api/src/modules/suppliers/model.ts | Standardize to tenantId+branchId |
| apps/api/src/modules/suppliers/service.ts | Extend with payment allocation, ledger calculation |
| apps/api/src/modules/index.ts | Register new routes (pharmacy sales, inventory batches, etc.) |
| packages/permissions/src/index.ts | Add additional pharmacy/inventory permissions if needed |

### New Frontend Files

| Path | Purpose |
|------|---------|
| apps/clinic-web/src/pages/pharmacy/PharmacyDashboardPage.tsx | Full dashboard with real metrics, charts, alerts |
| apps/clinic-web/src/pages/pharmacy/MedicineMasterPage.tsx | Full CRUD for medicines with search, barcode, bulk import |
| apps/clinic-web/src/pages/pharmacy/PosPage.tsx | Complete POS with barcode scanning, cart, payment, A5 print |
| apps/clinic-web/src/pages/pharmacy/PendingPrescriptionsPage.tsx | Prescription dispensing queue (stub) |
| apps/clinic-web/src/pages/pharmacy/BatchManagementPage.tsx | Batch management (stub) |
| apps/clinic-web/src/pages/pharmacy/StockMovementsPage.tsx | Stock movement ledger (stub) |
| apps/clinic-web/src/pages/pharmacy/StockAdjustmentsPage.tsx | Stock adjustments (stub) |
| apps/clinic-web/src/pages/pharmacy/StockTransfersPage.tsx | Inter-branch transfers (stub) |
| apps/clinic-web/src/pages/pharmacy/PhysicalStockAuditPage.tsx | Physical audit (stub) |
| apps/clinic-web/src/pages/pharmacy/ExpiryManagementPage.tsx | Expiry dashboard (stub) |
| apps/clinic-web/src/pages/pharmacy/DamagedStockPage.tsx | Damaged stock/recall (stub) |
| apps/clinic-web/src/pages/pharmacy/PurchaseOrdersPage.tsx | Purchase orders (stub) |
| apps/clinic-web/src/pages/pharmacy/GoodsReceiptPage.tsx | Goods receipt (stub) |
| apps/clinic-web/src/pages/pharmacy/PurchaseInvoicesPage.tsx | Purchase invoices (stub) |
| apps/clinic-web/src/pages/pharmacy/PurchaseReturnsPage.tsx | Purchase returns (stub) |
| apps/clinic-web/src/pages/pharmacy/SuppliersPage.tsx | Supplier management (stub) |
| apps/clinic-web/src/pages/pharmacy/SupplierPaymentsPage.tsx | Supplier payments (stub) |
| apps/clinic-web/src/pages/pharmacy/SalesHistoryPage.tsx | Sales history (stub) |
| apps/clinic-web/src/pages/pharmacy/PharmacyReturnsPage.tsx | Customer returns (stub) |
| apps/clinic-web/src/pages/pharmacy/PharmacyReportsPage.tsx | Reports (stub) |
| apps/clinic-web/src/pages/pharmacy/PharmacySettingsPage.tsx | Settings (stub) |
| apps/clinic-web/src/api.ts | Add pharmacyApi client with all endpoint functions |
| apps/clinic-web/src/components/pharmacy/BarcodeScanner.tsx | Barcode scanner component for POS |
| apps/clinic-web/src/components/pharmacy/Cart.tsx | POS cart component |
| apps/clinic-web/src/components/pharmacy/BatchSelector.tsx | FEFO batch selection component |

### Modified Frontend Files

| Path | Changes |
|------|---------|
| apps/clinic-web/src/components/layout/Sidebar.tsx | Add complete pharmacy nav group with all sections |
| apps/clinic-web/src/routes/index.tsx | Add pharmacy routes with permission guards |
| apps/clinic-web/src/pages/common/ModuleWorkspacePage.tsx | Add pharmacy module configs for stub pages |

### Deleted Files
None.

### Configuration Updates
None required beyond existing configuration.

## Functions

### New Backend Functions

| Function | File | Signature | Purpose |
|----------|------|-----------|---------|
| createDispensingRecord | pharmacy/dispensing.service.ts | (tenantId, branchId, input, actorId) => Promise<DispensingRecord> | Create dispensing record from prescription |
| allocateBatchesFEFO | pharmacy/dispensing.service.ts | (medicineId, branchId, quantity) => Promise<BatchAllocation[]> | FEFO batch allocation |
| reserveStock | inventory/stock-movements.service.ts | (tenantId, branchId, medicineId, batchId, qty, ttl) => Promise<Reservation> | Atomic stock reservation |
| releaseReservation | inventory/stock-movements.service.ts | (reservationId, reason) => Promise<void> | Release stock reservation |
| createPharmacySale | pharmacy/sales.service.ts | (tenantId, branchId, input, actorId, idempotencyKey) => Promise<Sale> | Transactional sale creation |
| finalizePharmacySale | pharmacy/sales.service.ts | (saleId, actorId) => Promise<Sale> | Finalize sale, deduct inventory, post accounting |
| createCustomerReturn | pharmacy/returns.service.ts | (tenantId, branchId, input, actorId) => Promise<Return> | Create customer return |
| processPurchaseReturn | purchases/purchase-returns.service.ts | (tenantId, branchId, input, actorId) => Promise<PurchaseReturn> | Process supplier return |
| createGoodsReceipt | purchases/goods-receipts.service.ts | (tenantId, branchId, input, actorId) => Promise<GoodsReceipt> | Create goods receipt |
| finalizePurchaseInvoice | purchases/purchase-invoices.service.ts | (invoiceId, actorId) => Promise<Purchase> | Finalize purchase invoice, update stock |
| requestStockTransfer | inventory/stock-transfers.service.ts | (tenantId, input, actorId) => Promise<Transfer> | Request inter-branch transfer |
| receiveStockTransfer | inventory/stock-transfers.service.ts | (transferId, receivedItems, actorId) => Promise<Transfer> | Receive transferred stock |
| createStockAdjustment | inventory/stock-adjustments.service.ts | (tenantId, branchId, input, actorId) => Promise<Adjustment> | Create stock adjustment |
| finalizePhysicalAudit | inventory/stock-audits.service.ts | (auditId, actorId) => Promise<Audit> | Finalize physical audit |
| postPharmacyJournalEntry | pharmacy/accounting.service.ts | (transactionType, references, actorId) => Promise<JournalEntry> | Post balanced journal entry |
| calculatePharmacyProfit | pharmacy/profit.service.ts | (tenantId, branchId, dateFrom, dateTo) => Promise<ProfitReport> | Calculate gross profit |
| generatePharmacyAlerts | pharmacy/alerts.service.ts | (tenantId, branchId) => Promise<Alert[]> | Generate stock/expiry alerts |

### Modified Backend Functions

| Function | File | Changes |
|----------|------|---------|
| list | pharmacy/service.ts | Fix tenantId/clinicId filter mismatch |
| createSale | pharmacy/service.ts | Replace with transactional createPharmacySale |
| list | inventory/service.ts | Standardize to tenantId |
| create | inventory/service.ts | Standardize to tenantId |
| list | purchases/service.ts | Standardize to tenantId |
| create | purchases/service.ts | Standardize to tenantId |
| list | suppliers/service.ts | Standardize to tenantId |
| create | suppliers/service.ts | Standardize to tenantId |

### New Frontend Functions

| Function | File | Purpose |
|----------|------|---------|
| usePharmacyDashboard | pages/pharmacy/PharmacyDashboardPage.tsx | Fetch dashboard metrics |
| useMedicineMaster | pages/pharmacy/MedicineMasterPage.tsx | Medicine CRUD operations |
| usePOSSession | pages/pharmacy/PosPage.tsx | POS cart, barcode scanning, checkout |
| scanBarcode | components/pharmacy/BarcodeScanner.tsx | Handle barcode input |
| addToCart | components/pharmacy/Cart.tsx | Add medicine to POS cart |
| checkout | components/pharmacy/Cart.tsx | Finalize sale and print A5 |

### Modified Frontend Functions

| Function | File | Changes |
|----------|------|---------|
| SIDEBAR_NAV_GROUPS | Sidebar.tsx | Add complete pharmacy nav group |
| routes | routes/index.tsx | Add pharmacy routes |

## Classes

### New Backend Classes

| Class | File | Key Methods | Inheritance |
|-------|------|-------------|-------------|
| DispensingService | pharmacy/dispensing.service.ts | createDispensingRecord, allocateBatchesFEFO, dispensePrescription | None |
| PharmacySalesService | pharmacy/sales.service.ts | createSaleDraft, validateCart, finalizeSale, voidSale | None |
| PharmacyReturnsService | pharmacy/returns.service.ts | createReturn, approveReturn, processRefund | None |
| StockMovementsService | inventory/stock-movements.service.ts | recordMovement, reserveStock, releaseReservation | None |
| BatchesService | inventory/batches.service.ts | createBatch, getAvailableBatches, updateBatchStatus | None |
| StockAdjustmentsService | inventory/stock-adjustments.service.ts | requestAdjustment, approveAdjustment, postAdjustment | None |
| StockTransfersService | inventory/stock-transfers.service.ts | requestTransfer, approveTransfer, dispatchTransfer, receiveTransfer | None |
| StockAuditsService | inventory/stock-audits.service.ts | createAudit, recordCount, finalizeAudit | None |
| ExpiryService | inventory/expiry.service.ts | getExpiryReport, classifyExpired, generateAlerts | None |
| DamagedStockService | inventory/damaged-stock.service.ts | recordDamage, processRecall, disposeStock | None |
| OpeningStockService | inventory/opening-stock.service.ts | createOpeningStock, finalizeOpeningStock | None |
| BarcodeService | inventory/barcode.service.ts | lookupBarcode, registerBarcode, generateLabel | None |
| GoodsReceiptsService | purchases/goods-receipts.service.ts | createReceipt, inspectReceipt, acceptReceipt | None |
| PurchaseInvoicesService | purchases/purchase-invoices.service.ts | createInvoice, finalizeInvoice, preventDuplicate | None |
| PurchaseReturnsService | purchases/purchase-returns.service.ts | createReturn, approveReturn, adjustCredit | None |
| SupplierPaymentsService | suppliers/supplier-payments.service.ts | recordPayment, allocatePayment, getLedger | None |
| SupplierLedgerService | suppliers/supplier-ledger.service.ts | calculateBalance, getAgeingReport | None |
| PharmacySettingsService | pharmacy/settings.service.ts | getSettings, updateSettings | None |
| PharmacyAlertsService | pharmacy/alerts.service.ts | createAlert, acknowledgeAlert, resolveAlert | None |
| PharmacyAccountingService | pharmacy/accounting.service.ts | postSaleEntry, postPurchaseEntry, postReturnEntry | None |
| PharmacyProfitService | pharmacy/profit.service.ts | calculateGrossProfit, getCOGS | None |
| PharmacyReportsService | pharmacy/reports.service.ts | getSalesReport, getInventoryReport, getProfitReport | None |

### Modified Backend Classes

| Class | File | Modifications |
|-------|------|---------------|
| PharmacyService | pharmacy/service.ts | Replace list/createSale with full sale lifecycle; fix tenantId filter |
| InventoryService | inventory/service.ts | Add batch, stock movement, reservation methods |
| PurchasesService | purchases/service.ts | Add goods receipt, purchase invoice, purchase return methods |
| SuppliersService | suppliers/service.ts | Add payment, ledger methods |

## Dependencies

### New Packages (backend)
None — all existing dependencies (mongoose, zod, express, puppeteer, socket.io, etc.) are sufficient.

### New Packages (frontend)
None — all existing dependencies (react, react-router-dom, lucide-react, tailwindcss, framer-motion, zustand, etc.) are sufficient.

### Integration Requirements
- MongoDB indexes for new collections (tenant-scoped, batch, barcode, expiry)
- Socket.IO for real-time notifications (already configured)
- Redis for caching (already configured)
- Puppeteer for A5 PDF generation (already configured)

## Testing

### Backend Test Files

| Path | Purpose |
|------|---------|
| apps/api/src/tests/pharmacy.test.ts | Medicine CRUD, batch management, FEFO, sales, returns |
| apps/api/src/tests/inventory.test.ts | Stock movements, reservations, adjustments, transfers, audits |
| apps/api/src/tests/purchases.test.ts | Purchase orders, goods receipts, purchase invoices, purchase returns |
| apps/api/src/tests/suppliers.test.ts | Supplier CRUD, payments, ledger, ageing |
| apps/api/src/tests/pharmacy-reconciliation.test.ts | Inventory and financial reconciliation scenario |

### Frontend Test Approach
- Manual browser verification for all core pages
- API integration testing through frontend
- Responsive UI verification at 1920px, 1440px, 1280px, 1024px, 768px, 390px, 360px

### Validation Strategy
1. Run `npx tsc --noEmit` on API and frontend
2. Run `npm run build` on API and frontend
3. Execute all 89+ tests listed in requirements
4. Execute reconciliation test (expected saleable stock: 220 tablets)
5. Execute E2E workflow test
6. Verify RBAC across all 6 pharmacy roles
7. Verify A5 PDF dimensions (148mm x 210mm)
8. Run Phase 1-4 regression tests

### Test Database
- Use isolated test database (not production)
- Use authorized test accounts
- Never insert test records into production

## Implementation Order

### Phase 5A: Backend Foundation (Models & Types)
1. Update `packages/shared-types/src/index.ts` — add pharmacy enums and types
2. Verify `packages/permissions/src/index.ts` — pharmacy permissions exist
3. Update `apps/api/src/modules/pharmacy/model.ts` — standardize to tenantId+branchId, add missing fields
4. Update `apps/api/src/modules/inventory/model.ts` — standardize to tenantId+branchId, add batch status, reserved quantities
5. Update `apps/api/src/modules/purchases/model.ts` — standardize to tenantId+branchId, add purchase invoice fields
6. Update `apps/api/src/modules/suppliers/model.ts` — standardize to tenantId+branchId
7. Create new models: StockReservation, StockAdjustment, StockTransfer, StockAudit, DamagedStock, StockQuarantine, ProductRecall, OpeningStock, DispensingRecord, PharmacySettings, PharmacyAlert

### Phase 5B: Backend Services
8. Create `pharmacy/dispensing.service.ts` — FEFO allocation, dispensing records
9. Create `pharmacy/sales.service.ts` — transactional sale creation, finalization
10. Create `pharmacy/returns.service.ts` — customer returns, quarantine
11. Create `pharmacy/accounting.service.ts` — journal entry posting
12. Create `pharmacy/profit.service.ts` — gross profit, COGS
13. Create `pharmacy/reports.service.ts` — pharmacy reports
14. Create `pharmacy/settings.service.ts` — settings CRUD
15. Create `pharmacy/alerts.service.ts` — alert management
16. Create `inventory/batches.service.ts` — batch management, FEFO
17. Create `inventory/stock-movements.service.ts` — movements, reservations, concurrency
18. Create `inventory/stock-adjustments.service.ts` — adjustment workflow
19. Create `inventory/stock-transfers.service.ts` — inter-branch transfers
20. Create `inventory/stock-audits.service.ts` — physical audit
21. Create `inventory/expiry.service.ts` — expiry management
22. Create `inventory/damaged-stock.service.ts` — damaged stock, recall
23. Create `inventory/opening-stock.service.ts` — opening stock
24. Create `inventory/barcode.service.ts` — barcode management
25. Create `purchases/goods-receipts.service.ts` — goods receipt workflow
26. Create `purchases/purchase-invoices.service.ts` — purchase invoice workflow
27. Create `purchases/purchase-returns.service.ts` — purchase returns
28. Create `suppliers/supplier-payments.service.ts` — supplier payments
29. Create `suppliers/supplier-ledger.service.ts` — supplier ledger
30. Create `apps/api/src/migrations/001_pharmacy_indexes.ts` — database indexes

### Phase 5C: Backend Controllers & Routes
31. Update `apps/api/src/modules/pharmacy/controller.ts` — all pharmacy controllers
32. Update `apps/api/src/modules/pharmacy/routes.ts` — all pharmacy routes with RBAC
33. Update `apps/api/src/modules/pharmacy/validation.ts` — Zod schemas
34. Update `apps/api/src/modules/pharmacy/types.ts` — DTO interfaces
35. Create controllers and routes for inventory, purchases, suppliers extended modules
36. Update `apps/api/src/modules/index.ts` — register all new routes
37. Run `npx tsc --noEmit -p apps/api/tsconfig.json`
38. Run `npm run build` on API

### Phase 5D: Frontend Core Pages
39. Update `apps/clinic-web/src/components/layout/Sidebar.tsx` — complete pharmacy nav group
40. Update `apps/clinic-web/src/routes/index.tsx` — pharmacy routes with permission guards
41. Update `apps/clinic-web/src/api.ts` — add pharmacyApi client
42. Build `apps/clinic-web/src/pages/pharmacy/PharmacyDashboardPage.tsx` — full dashboard
43. Build `apps/clinic-web/src/pages/pharmacy/MedicineMasterPage.tsx` — full CRUD
44. Build `apps/clinic-web/src/pages/pharmacy/PosPage.tsx` — complete POS
45. Build `apps/clinic-web/src/components/pharmacy/BarcodeScanner.tsx`
46. Build `apps/clinic-web/src/components/pharmacy/Cart.tsx`
47. Build `apps/clinic-web/src/components/pharmacy/BatchSelector.tsx`
48. Run `npm run build` on clinic-web
49. Run typecheck on frontend

### Phase 5E: Frontend Stub Pages
50. Create stub pages for all secondary pharmacy sections using ModuleWorkspacePage
51. Update `apps/clinic-web/src/pages/common/ModuleWorkspacePage.tsx` — add pharmacy configs

### Phase 5F: Database & Seeds
52. Execute database migrations for indexes
53. Seed units, dosage forms, tax categories, regulatory classifications
54. Verify indexes are created correctly

### Phase 5G: Testing
55. Execute all backend tests (medicine, inventory, purchases, suppliers, reconciliation)
56. Execute frontend manual verification (all core pages, responsive)
57. Execute RBAC verification across 6 roles
58. Execute A5 PDF dimension verification
59. Execute E2E workflow test
60. Execute Phase 1-4 regression tests
61. Fix failures and rerun

### Phase 5H: Documentation
62. Update `docs/IMPLEMENTATION_STATUS.md`
63. Update `docs/REQUIREMENTS_TRACEABILITY.md`
64. Create `docs/PHASE_05_VERIFICATION.md`
65. Create `docs/INVENTORY_CALCULATION_RULES.md`
66. Create `docs/PHARMACY_ACCOUNTING_RULES.md`
67. Update `docs/A5_PRINT_VERIFICATION.md`
68. Generate sample PDFs in `docs/print-samples/`