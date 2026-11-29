# Billing Calculation Rules

**Status**: IMPLEMENTED  
**Currency**: INR (Indian Rupee)  
**Precision**: Integer paise (1 INR = 100 paise)  
**No floating-point arithmetic** for monetary amounts

---

## Calculation Order

1. **Line Item Level:**
   - Gross Amount = Quantity × Unit Price (integer paise)
   - Discount Amount = min(Discount Value, Gross Amount)
     - Flat: discount value in paise
     - Percent: (Gross × discount_bps) / 10000 (max 100%)
   - Taxable Amount = Gross Amount - Discount Amount
   - Tax Amount:
     - Exclusive: (Taxable × tax_rate_bps) / 10000
     - Inclusive: (Taxable × tax_rate_bps) / (10000 + tax_rate_bps)
   - CGST/SGST: (Taxable × cgst/sgst_bps) / 10000
   - IGST: (Taxable × igst_bps) / 10000
   - Net Amount = Taxable Amount + Tax Amount

2. **Invoice Level:**
   - Subtotal = Σ Gross Amounts
   - Total Discounts = Σ Line Discounts + Invoice-Level Discount
   - Invoice-Level Discount:
     - Flat: min(discount_value, Subtotal - Line Discounts)
     - Percent: min(((Subtotal - Line Discounts) × bps) / 10000, Subtotal - Line Discounts)
   - Taxable Total = Σ Taxable Amounts - Invoice-Level Discount
   - Tax Total = Σ Tax Amounts
   - Round Off = configured value
   - Grand Total = Taxable Total + Tax Total + Round Off (min 0)
   - Paid Amount = captured payments
   - Advance Applied = allocated advances
   - Balance Due = Grand Total - Paid Amount - Advance Applied (min 0)

---

## Validation Rules

| Rule | Description |
|------|-------------|
| No negative totals | Grand total, balance due, taxable amount ≥ 0 |
| Discount ≤ subtotal | Total discounts cannot exceed subtotal |
| Paid + advance ≤ grand total | Prevents overpayment without advance |
| Quantity ≥ 1 | Minimum quantity is 1 |
| Tax rate 0-100% | Max 10000 bps (100%) |
| 100% discount requires authorization | Owner approval and reason required |

---

## Discount Rules

| Type | Max Value | Approval Required |
|------|-----------|-------------------|
| Item-level flat | Item gross amount | No |
| Item-level percent | 100% | No |
| Invoice-level flat | Subtotal - line discounts | Above receptionist limit |
| Invoice-level percent | 100% | Above receptionist limit |
| 100% discount | Full amount | Owner + reason |

---

## Tax Calculation

- Tax-exempt services: 0% tax rate
- CGST + SGST for intra-state (same state)
- IGST for inter-state (different state)
- Tax-inclusive pricing supported
- HSN/SAC codes configurable per service

---

## Rounding Policy

- All amounts rounded to nearest integer paise
- Round-off field for final adjustment
- Tax calculated on discounted taxable amount
- No floating-point arithmetic used

---

## Round-off Rules

- Round-off can be positive or negative
- Grand total never goes below 0 due to round-off
- Round-off applied after tax calculation

---

## Payment Allocation

- Payments allocated to invoices via PaymentAllocation records
- Advance allocated to invoices via AdvanceAllocation records
- Double allocation prevented (unique indexes)
- Balance due derived from payments + advances, not stored directly
