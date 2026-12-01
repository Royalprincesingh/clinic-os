import mongoose,{type ClientSession,Types} from 'mongoose';
import {Medicine,MedicineBatch,InventoryBalance,StockMovement} from '../inventory/model.js';
import {BadRequestError,ConflictError,NotFoundError} from '../../shared/errors.js';
export async function receiveStock(clinicId:string,branchId:string,medicineId:string,input:{batchNumber:string;expiry:string;quantity:number;purchasePricePaise:number},actorId:string){
 const expiry=new Date(input.expiry+'T23:59:59.999+05:30');
 const calendar=new Date(input.expiry+'T00:00:00Z');
 if(!Number.isFinite(expiry.getTime())||calendar.toISOString().slice(0,10)!==input.expiry||expiry<=new Date())throw new BadRequestError('Enter a valid future batch expiry');
 const session=await mongoose.startSession();
 try{
  let result:unknown;
  await session.withTransaction(async()=>{
   const scope={clinicId,branchId,medicineId};
   const med=await Medicine.findOne({_id:medicineId,clinicId,status:'active'}).session(session);
   if(!med)throw new NotFoundError('Active medicine');
   if(input.purchasePricePaise>med.defaultMrpPaise)throw new BadRequestError('Purchase price cannot exceed MRP');
   if(await MedicineBatch.exists({...scope,batchNumber:input.batchNumber}).session(session))throw new ConflictError('Batch already received. Check stock before entering again.');
   const [batch]=await MedicineBatch.create([{...scope,batchNumber:input.batchNumber,expiryDate:expiry,purchasePricePaise:input.purchasePricePaise,mrpPaise:med.defaultMrpPaise,sellingPricePaise:med.defaultSellingPricePaise,receivedBaseQuantity:input.quantity,availableBaseQuantity:input.quantity,reservedBaseQuantity:0,status:'active',createdBy:actorId}],{session});
   const balance=await InventoryBalance.findOneAndUpdate(scope,{$inc:{onHandBaseQuantity:input.quantity,availableBaseQuantity:input.quantity,valuationPaise:input.quantity*input.purchasePricePaise},$set:{lastMovementAt:new Date()},$setOnInsert:{reservedBaseQuantity:0,createdBy:actorId}},{session,upsert:true,new:true,setDefaultsOnInsert:false});
   await Medicine.updateOne({_id:medicineId,clinicId},{$set:{trackBatches:true,trackExpiry:true}},{session});
   await StockMovement.create([{...scope,batchId:batch!._id,movementType:'purchase_in',quantityDelta:input.quantity,balanceAfter:balance!.onHandBaseQuantity,unitCostPaise:input.purchasePricePaise,reason:'Received batch '+input.batchNumber,createdBy:actorId}],{session});
   result={batch,balance};
  });
  return result;
 }finally{await session.endSession();}
}
export async function consumeInvoiceStock(clinicId:string,branchId:string,invoice:{_id:unknown;lineItems:{itemType:string;medicineId?:Types.ObjectId;quantity:number}[]},actorId:string|undefined,session:ClientSession){
 const quantities=new Map<string,number>();
 for(const line of invoice.lineItems)if(line.itemType==='medicine'&&line.medicineId){const id=String(line.medicineId);quantities.set(id,(quantities.get(id)??0)+line.quantity);}
 for(const [medicineId,quantity] of quantities){
  const med=await Medicine.findOne({_id:medicineId,clinicId,status:'active'}).session(session);
  if(!med)throw new BadRequestError('Medicine unavailable at finalization');
  if(med.prescriptionRequired||!['OTC','Consumable'].includes(med.regulatorySchedule))throw new BadRequestError('Prescription-controlled sales are not enabled');
  if(!med.trackBatches)continue;
  const scope={clinicId,branchId,medicineId};
  const batches=await MedicineBatch.find({...scope,status:'active',expiryDate:{$gte:new Date()},availableBaseQuantity:{$gt:0}}).sort({expiryDate:1,_id:1}).session(session);
  let remaining=quantity;
  const balance=await InventoryBalance.findOne(scope).session(session);
  if(!balance||balance.availableBaseQuantity<quantity||batches.reduce((sum,b)=>sum+Math.max(0,b.availableBaseQuantity-b.reservedBaseQuantity),0)<quantity)throw new ConflictError('Insufficient non-expired stock for '+med.name);
  for(const b of batches){
   const take=Math.min(remaining,Math.max(0,b.availableBaseQuantity-b.reservedBaseQuantity));
   if(!take)continue;
   b.availableBaseQuantity-=take;if(b.availableBaseQuantity===0)b.status='exhausted';
   await b.save({session});
   balance.onHandBaseQuantity-=take;balance.availableBaseQuantity-=take;balance.valuationPaise-=take*b.purchasePricePaise;balance.lastMovementAt=new Date();
   if(balance.valuationPaise<0)throw new ConflictError('Stock valuation is inconsistent; reconcile inventory first');
   await StockMovement.create([{...scope,batchId:b._id,movementType:'sale_out',quantityDelta:-take,balanceAfter:balance.onHandBaseQuantity,unitCostPaise:b.purchasePricePaise,referenceType:'Invoice',referenceId:invoice._id,reason:'Finalized clinic bill',createdBy:actorId}],{session});
   remaining-=take;if(!remaining)break;
  }
  await balance.save({session});
 }
}

// Physically returned medicines are quarantined, not automatically returned to saleable stock.
export async function recordPhysicalReturn(clinicId:string,branchId:string,saleId:string,input:{quantity:number;reason:string;requestId:string},actorId:string){
 const session=await mongoose.startSession();
 try{
  let result:unknown;
  await session.withTransaction(async()=>{
   const scope={clinicId,branchId};
   const existing=await StockMovement.findOne({...scope,returnRequestId:input.requestId}).session(session);
   if(existing){if(String(existing.returnOfMovementId)!==saleId||existing.quantityDelta!==input.quantity||existing.reason!==input.reason)throw new ConflictError('Return request already used for different details');result=existing.toObject();return;}
   const sale=await StockMovement.findOne({...scope,_id:saleId,movementType:'sale_out',referenceType:'Invoice'}).session(session);
   if(!sale||!sale.batchId)throw new NotFoundError('Recorded invoice stock movement');
   const medicineId=sale.medicineId,stockScope={...scope,medicineId};
   const source=await MedicineBatch.findOne({...stockScope,_id:sale.batchId}).session(session);
   if(!source)throw new ConflictError('Original batch missing. Reconcile stock before accepting returns.');
   const previous=await StockMovement.find({...scope,returnOfMovementId:sale._id,movementType:'sale_return_in'}).session(session).lean();
   const remaining=-sale.quantityDelta-previous.reduce((n,m)=>n+m.quantityDelta,0);
   if(input.quantity>remaining)throw new ConflictError('Return quantity exceeds units originally sold and not yet returned');
   const quarantine=await MedicineBatch.findOneAndUpdate({...stockScope,batchNumber:'RET-'+String(sale._id)},{$inc:{receivedBaseQuantity:input.quantity,availableBaseQuantity:input.quantity},$setOnInsert:{expiryDate:source.expiryDate,purchasePricePaise:0,mrpPaise:source.mrpPaise,sellingPricePaise:source.sellingPricePaise,reservedBaseQuantity:0,status:'quarantined',createdBy:actorId}},{upsert:true,new:true,session,setDefaultsOnInsert:false});
   if(!quarantine||quarantine.status!=='quarantined')throw new ConflictError('Return quarantine batch unavailable');
   const balance=await InventoryBalance.findOneAndUpdate(stockScope,{$inc:{onHandBaseQuantity:input.quantity},$set:{lastMovementAt:new Date()}},{new:true,session});
   if(!balance)throw new ConflictError('Stock balance missing');
   const [movement]=await StockMovement.create([{...stockScope,batchId:quarantine._id,movementType:'sale_return_in',quantityDelta:input.quantity,balanceAfter:balance.onHandBaseQuantity,unitCostPaise:0,referenceType:'Invoice',referenceId:sale.referenceId,returnOfMovementId:sale._id,returnRequestId:input.requestId,reason:input.reason,createdBy:actorId}],{session});
   result=movement!.toObject();
  });
  return result;
 }finally{await session.endSession();}
}
