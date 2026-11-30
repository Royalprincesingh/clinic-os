export function isMoneyPaise(value:unknown):value is number {
 return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
}
export function needsInvoiceReview(row:{grandTotalPaise?:unknown;paidAmountPaise?:unknown;outstandingAmountPaise?:unknown;patientNameSnapshot?:unknown;lineItems?:unknown;status?:unknown;isLocked?:unknown}):boolean {
 return !isMoneyPaise(row.grandTotalPaise)||!isMoneyPaise(row.paidAmountPaise)||!isMoneyPaise(row.outstandingAmountPaise)||typeof row.patientNameSnapshot!=='string'||!row.patientNameSnapshot.trim()||!Array.isArray(row.lineItems)||row.lineItems.length===0||!['draft','unpaid','partially_paid','paid','cancelled','partially_refunded','refunded','adjusted'].includes(String(row.status))||typeof row.isLocked!=='boolean'||(row.status==='draft'?row.isLocked:!row.isLocked);
}
