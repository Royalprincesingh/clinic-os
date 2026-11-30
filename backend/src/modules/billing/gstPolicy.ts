export function hasGstRegistration(gstin?: string | null): boolean {
  return Boolean(gstin?.trim());
}

// Unregistered issuers cannot collect GST. Keep the catalogue selling price unchanged.
export function withoutCollectedGst() {
  return {taxRateBps:0,cgstRateBps:0,sgstRateBps:0,igstRateBps:0,isTaxInclusive:false};
}
