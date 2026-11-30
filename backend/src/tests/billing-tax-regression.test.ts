import {describe,it,expect} from 'vitest';
import {hasGstRegistration,withoutCollectedGst} from '../modules/billing/gstPolicy.js';
import {calculateLineItem,calculateInvoiceTotals} from '@clinic-os/utilities';
describe('Billing monetary regression',()=>{
 it('does not charge GST twice for inclusive prices',()=>{
  const x=calculateLineItem({quantity:1,unitPricePaise:11800,taxRateBps:1800,cgstRateBps:900,sgstRateBps:900,isTaxInclusive:true});
  expect(x).toMatchObject({taxableAmountPaise:10000,taxAmountPaise:1800,netAmountPaise:11800,cgstAmountPaise:900,sgstAmountPaise:900});
  expect(calculateInvoiceTotals([x]).grandTotalPaise).toBe(11800);
 });
 it('adds exclusive IGST once',()=>{
  expect(calculateLineItem({quantity:1,unitPricePaise:10000,taxRateBps:1800,igstRateBps:1800})).toMatchObject({netAmountPaise:11800,igstAmountPaise:1800,taxableAmountPaise:10000});
 });
 it('preserves exempt prices',()=>{
  expect(calculateLineItem({quantity:1,unitPricePaise:50000})).toMatchObject({netAmountPaise:50000,taxAmountPaise:0});
 });
 it('reconciles rounded components',()=>{
  const x=calculateLineItem({quantity:1,unitPricePaise:101,taxRateBps:1800,cgstRateBps:900,sgstRateBps:900,isTaxInclusive:true});
  expect(x.cgstAmountPaise+x.sgstAmountPaise).toBe(x.taxAmountPaise);
  expect(x.taxableAmountPaise+x.taxAmountPaise).toBe(101);
 });
});

describe('Unregistered clinic billing',()=>{
 it('detects absent or blank GSTIN',()=>{expect(hasGstRegistration()).toBe(false);expect(hasGstRegistration('  ')).toBe(false);expect(hasGstRegistration('09ABCDE1234F1Z5')).toBe(true);});
 it('keeps a medicine selling price and collects no GST',()=>{const x=calculateLineItem({quantity:1,unitPricePaise:300000,...withoutCollectedGst()});expect(x).toMatchObject({netAmountPaise:300000,taxAmountPaise:0,cgstAmountPaise:0,sgstAmountPaise:0,igstAmountPaise:0});});
 it('combines non-GST service and medicines with an invoice discount',()=>{const service=calculateLineItem({quantity:1,unitPricePaise:50000,...withoutCollectedGst()});const medicine=calculateLineItem({quantity:2,unitPricePaise:12000,...withoutCollectedGst()});expect(calculateInvoiceTotals([service,medicine],{invoiceLevelDiscountType:'flat',invoiceLevelDiscountValue:4000})).toMatchObject({grandTotalPaise:70000,taxTotalPaise:0});});
});
