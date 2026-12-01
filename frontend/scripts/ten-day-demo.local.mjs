import { chromium } from 'playwright';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const base='http://127.0.0.1:4000';
const uri='mongodb://127.0.0.1:27017/clinic_os_e2e_test?replicaSet=rs0&directConnection=true';
const clinic='67484d720000000000000001';
const marker='DEMO10-20261201';
const planned=[[18,4],[24,7],[21,5],[30,8],[19,6],[26,9],[32,11],[20,8],[28,10],[35,12]];
const dates=planned.map((_,i)=>new Date(Date.UTC(2026,10,22+i)).toISOString().slice(0,10));
let browser;
const summary=[];
try {
 await mongoose.connect(uri);
 const db=mongoose.connection.db;
 assert.equal(db.databaseName,'clinic_os_e2e_test');
 const testClinic=await db.collection('clinics').findOne({_id:new mongoose.Types.ObjectId(clinic)});
 assert.equal(testClinic.slug,'northstar-family-clinic');
 assert.equal(testClinic.name,'E2E Clinic Updated');
 assert.equal(await db.collection('patients').countDocuments({notes:marker}),0,'Demo already exists; refusing duplicate generation');
 browser=await chromium.launch({headless:false,args:['--window-size=1440,900']});
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 await page.goto(base+'/login');
 await page.locator('input[type=email]').fill('admin@clinic.local');
 await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);
 await page.locator('button[type=submit]').click();
 await page.waitForURL('**/clinic/**');
 const token=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.accessToken);
 const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.user);
 console.log('Visible browser signed in to isolated demo clinic');
 async function api(path,method='GET',data){
  const r=await fetch(base+'/api/v1'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
  const j=await r.json();assert.ok(r.ok,path+' '+r.status+' '+JSON.stringify(j).slice(0,500));return j.data;
 }
 const clinicProfile=await api('/settings/profile');assert.equal(clinicProfile.name,'E2E Clinic Updated');
 const svc=(await api('/services')).find(x=>x.name==='E2E Service');
 const med=(await api('/pharmacy/catalogue')).find(x=>x.name==='E2E Medicine');
 const doctor=(await api('/doctors')).find(x=>x.name==='E2E Doctor');
 const expenseCategory=(await api('/expenses/categories/all')).find(x=>x.name==='E2E Category Updated');
 assert.ok(svc&&med&&doctor&&expenseCategory);
 const allPatients=[];let seq=0, billSeq=0;
 const oid=id=>new mongoose.Types.ObjectId(id);
 const serviceItem={serviceId:svc._id,itemType:'service',description:svc.name,quantity:1,unitPricePaise:svc.basePricePaise};
 const medicineItem={medicineId:med._id,itemType:'medicine',description:med.name,quantity:1,unitPricePaise:med.defaultSellingPricePaise,isTaxInclusive:true};
 for(let d=0;d<dates.length;d++){
  const [newCount,repeatCount]=planned[d],date=dates[d],stamp=new Date(date+'T09:00:00+05:30');
  const prior=[...allPatients],newPatients=[];
  for(let n=0;n<newCount;n++){
   const p=await api('/patients','POST',{name:'Demo Patient '+String(++seq).padStart(3,'0'),mobile:String(9900000000+seq),gender:seq%2?'Female':'Male',age:18+seq%62,notes:marker});
   newPatients.push(p);allPatients.push(p);
  }
  // Shift timestamps only for records generated in the isolated historical demo.
  await db.collection('patients').updateMany({_id:{$in:newPatients.map(p=>oid(p._id))},notes:marker},{$set:{createdAt:stamp,updatedAt:stamp}});
  const pool=prior.length?prior:newPatients;
  const repeats=Array.from({length:repeatCount},(_,i)=>pool[(d*13+i*7)%pool.length]);
  let billed=0,paid=0,due=0,mixed=0;const ids=[];
  for(const [i,p] of [...newPatients,...repeats].entries()){
   const repeat=i>=newCount;const useMedicine=!repeat&&i%3===0;const items=useMedicine?[serviceItem,medicineItem]:[serviceItem];
   const draft=await api('/billing/draft','POST',{patientId:p._id,doctorId:doctor._id,invoiceType:repeat?'follow_up':useMedicine?'mixed':'consultation',items,notes:marker});
   const inv=await api('/billing/'+draft._id+'/finalize','POST',{});
   const total=inv.grandTotalPaise;billSeq++;
   const amount=billSeq%10===0?0:billSeq%5===0?Math.floor(total/200)*100:total;
   if(amount>0){const method=billSeq%2===0?'upi':'cash';await api('/payments','POST',{invoiceId:inv._id,patientId:p._id,amount:amount/100,method,...(method==='upi'?{transactionReference:marker+'-'+billSeq}:{})});}
   const actual=await api('/billing/'+inv._id);
   assert.equal(actual.grandTotalPaise,total);assert.equal(actual.paidAmountPaise,amount);assert.equal(actual.outstandingAmountPaise,total-amount);assert.equal(actual.isLocked,true);
   billed+=total;paid+=amount;due+=total-amount;mixed+=useMedicine?1:0;ids.push(oid(inv._id));
  }
  await db.collection('invoices').updateMany({_id:{$in:ids}},{$set:{createdAt:stamp,finalizedAt:stamp,updatedAt:stamp}});
  await db.collection('invoicesnapshots').updateMany({invoiceId:{$in:ids}},{$set:{createdAt:stamp,updatedAt:stamp,'snapshotData.createdAt':stamp,'snapshotData.finalizedAt':stamp,'snapshotData.updatedAt':stamp}});
  await db.collection('payments').updateMany({invoiceId:{$in:ids}},{$set:{createdAt:stamp,updatedAt:stamp,paymentDate:stamp}});
  await db.collection('paymentreceipts').updateMany({invoiceId:{$in:ids}},{$set:{createdAt:stamp,updatedAt:stamp}});
  await db.collection('paymentallocations').updateMany({invoiceId:{$in:ids}},{$set:{createdAt:stamp,updatedAt:stamp}});
  const ex=await api('/expenses','POST',{categoryId:expenseCategory._id,description:marker+' Supplies '+date,expenseDate:stamp.toISOString(),amountPaise:25000+d*5000,paymentMethod:'cash'});
  await api('/expenses/'+ex._id+'/approve','PATCH',{});
  await api('/expenses/'+ex._id+'/pay','POST',{});
  await db.collection('expenses').updateOne({_id:oid(ex._id),description:marker+' Supplies '+date},{$set:{createdAt:stamp,updatedAt:stamp,paidAt:stamp}});
  const report=await api('/reports/register?kind=billing&from='+date+'&to='+date);
  const own=report.rows.filter(r=>String(r[2]).startsWith('Demo Patient '));
  assert.equal(own.length,newCount+repeatCount);
  assert.equal(Math.round(own.reduce((n,r)=>n+Number(r[5]),0)*100),billed);
  assert.equal(Math.round(own.reduce((n,r)=>n+Number(r[6]),0)*100),paid);
  assert.equal(Math.round(own.reduce((n,r)=>n+Number(r[7]),0)*100),due);
  summary.push({date,newPatients:newCount,repeatBills:repeatCount,bills:own.length,mixed,billed:billed/100,paid:paid/100,due:due/100,expense:(25000+d*5000)/100});
  writeFileSync('/tmp/clinic-ten-day-demo-results.json',JSON.stringify(summary,null,2));
  console.log('VERIFIED',JSON.stringify(summary.at(-1)));
  await page.goto(base+'/clinic/reports');
  await page.getByLabel('From',{exact:true}).fill(date);await page.getByLabel('To',{exact:true}).fill(date);
  await page.getByRole('button',{name:'Apply',exact:true}).click();
  await page.locator('tbody tr').filter({hasText:'Demo Patient'}).first().waitFor();
 }
 await page.getByLabel('From',{exact:true}).fill(dates[0]);await page.getByLabel('To',{exact:true}).fill(dates.at(-1));
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length>=333);
 const count=await page.locator('tbody tr').filter({hasText:'Demo Patient'}).count();
 assert.equal(count,333);
 await page.screenshot({path:'/tmp/clinic-ten-day-reports.png'});
 const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Excel',exact:true}).click();await (await dl).saveAs('/tmp/clinic-ten-day-report.xlsx');
 console.log('REPORT UI VERIFIED',count,'demo bill rows; Excel exported');
 const dashboard=await api('/dashboard');console.log('DASHBOARD',JSON.stringify(dashboard).slice(0,450));
 await page.goto(base+'/clinic/dashboard');await page.getByText('Registered patients',{exact:true}).waitFor();
 await page.screenshot({path:'/tmp/clinic-ten-day-dashboard.png'});
 const pStats=await api('/patients/stats');console.log('PATIENT_STATS',JSON.stringify(pStats));
 console.log('TOTAL',JSON.stringify(summary.reduce((t,r)=>({newPatients:t.newPatients+r.newPatients,repeatBills:t.repeatBills+r.repeatBills,bills:t.bills+r.bills,billed:t.billed+r.billed,paid:t.paid+r.paid,due:t.due+r.due,expense:t.expense+r.expense}),{newPatients:0,repeatBills:0,bills:0,billed:0,paid:0,due:0,expense:0})));
}finally{await mongoose.disconnect();if(browser)await browser.close();}
