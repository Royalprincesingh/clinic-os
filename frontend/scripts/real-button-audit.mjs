import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
if(process.env.CLINIC_ISOLATED_E2E!=='1')throw Error('Use only an isolated test deployment');
const base='http://127.0.0.1:4000';
const browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
const page=await context.newPage();
page.setDefaultTimeout(12000);
const results=[];
let token='',patientId='',invoiceId='';
const errors=[];
const networkErrors=[];
page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))networkErrors.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);});
page.on('pageerror',e=>errors.push(e.message));
page.on('dialog',d=>d.accept());
const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
const text=(name,scope=page)=>scope.getByText(name,{exact:true});
const go=async path=>{requireValue(token,'login');await page.goto(base+'/clinic/'+path);await page.locator('main h1').first().waitFor();};
const row=(name)=>page.locator('main tr').filter({hasText:name}).first();
const check=async(name,fn)=>{
 try{await fn();results.push({name,status:'PASS'});console.log('PASS',name);}
 catch(e){const message=String(e.message??e).slice(0,1400);const status=message.startsWith('Prerequisite not completed:')?'BLOCKED':'FAIL';results.push({name,status,message});console.error(status,name,message, 'URL',page.url(),'HTTP',networkErrors.slice(-5));await page.screenshot({path:'e2e-'+results.length+'.png',fullPage:true}).catch(()=>{});}
};
const requireValue=(value,name)=>{if(!value)throw Error('Prerequisite not completed: '+name);return value};
const api=async(path)=>{const res=await context.request.get(base+'/api/v1'+path,{headers:{Authorization:'Bearer '+requireValue(token,'login')}});assert.ok(res.ok(),path+': '+await res.text());return (await res.json()).data;};
const changed=async(path,name,predicate)=>{for(let j=0;j<8;j++){const data=await api(path);if(Array.isArray(data)&&data.some(x=>x.name===name&&predicate(x)))return;await page.waitForTimeout(500);}throw Error('Persisted record not found: '+name)};
const download=async name=>{const pending=page.waitForEvent('download');pending.catch(()=>{});await btn(name).click();const d=await pending;assert.match(d.suggestedFilename(),/\.pdf$/i);assert.equal(await d.failure(),null);};
try{
 await check('Login / password visibility / submit',async()=>{
  await page.goto(base+'/login');await page.locator('input[type=email]').fill('admin@clinic.local');await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);
  await btn('Show password').click();assert.equal(await page.locator('input[autocomplete=current-password]').getAttribute('type'),'text');await btn('Hide password').click();
  await page.locator('button[type=submit]').click();await page.waitForURL('**/clinic/**');
  token=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.accessToken);requireValue(token,'token');
 });
 for(const route of ['dashboard','patients','doctors','services','users','billing','billing/invoice/new','billing/payments','billing/pending-dues','billing/refunds','billing/advances','billing/credit-notes','billing/day-closing','pharmacy/medicines','expenses','reports','settings']){
  await check('Route '+route,async()=>{requireValue(token,'login');await go(route);assert.ok(!/Access Restricted|Permission Restricted|encountered an application error/i.test(await page.locator('main').innerText()));});
 }
 await check('Doctors / Add / Cancel',async()=>{await go('doctors');await btn('Add Doctor').click();await btn('Cancel').click();await btn('Save Doctor').waitFor({state:'hidden'});});
 await check('Doctors / Save',async()=>{
  await go('doctors');await btn('Add Doctor').click();await page.getByPlaceholder('e.g. Dr. Rajesh Sharma').fill('E2E Doctor');await page.getByPlaceholder('e.g. Cardiologist, General Physician').fill('General Medicine');await page.getByPlaceholder('e.g. MCI-2015-8849').fill('E2E-REG-01');await page.getByPlaceholder('e.g. MBBS, MD (Medicine)').fill('MBBS');await page.getByPlaceholder('500',{exact:true}).fill('500');await page.getByPlaceholder('e.g. 9876543210').fill('9000000001');await btn('Save Doctor').click();await changed('/doctors','E2E Doctor',x=>x.consultationFeePaise===50000);await row('E2E Doctor').waitFor();
 });
 await check('Doctors / Edit / Update / persisted fee',async()=>{await go('doctors');await row('E2E Doctor').getByRole('button',{name:'Edit',exact:true}).click();await page.getByPlaceholder('500',{exact:true}).fill('650');await btn('Update Doctor').click();await changed('/doctors','E2E Doctor',x=>x.consultationFeePaise===65000);});
 await check('Doctors / deactivate',async()=>{await go('doctors');await row('E2E Doctor').getByRole('button',{name:'Active',exact:true}).click();await changed('/doctors','E2E Doctor',x=>x.status==='inactive');});
 await check('Doctors / reactivate',async()=>{await go('doctors');await row('E2E Doctor').getByRole('button',{name:'Inactive',exact:true}).click();await changed('/doctors','E2E Doctor',x=>x.status==='active');});
 await check('Services / Add / Cancel',async()=>{await go('services');await btn('Add Service').click();await btn('Cancel').click();await btn('Save Service').waitFor({state:'hidden'});});
 await check('Services / Save',async()=>{await go('services');await btn('Add Service').click();await page.getByPlaceholder('e.g. OPD-GEN').fill('E2E-SVC');await page.getByPlaceholder('e.g. General Physician Consultation').fill('E2E Service');await page.getByPlaceholder('500',{exact:true}).fill('500');await btn('Save Service').click();await changed('/services','E2E Service',x=>x.basePricePaise===50000);});
 await check('Services / Edit / Update',async()=>{await go('services');await row('E2E Service').getByRole('button',{name:'Edit',exact:true}).click();await page.getByPlaceholder('500',{exact:true}).fill('600');await btn('Update Service').click();await changed('/services','E2E Service',x=>x.basePricePaise===60000);});
 await check('Services / deactivate',async()=>{await go('services');await row('E2E Service').getByRole('button',{name:'Active',exact:true}).click();await changed('/services','E2E Service',x=>x.isActive===false);});
 await check('Services / activate',async()=>{await go('services');await row('E2E Service').getByRole('button',{name:'Inactive',exact:true}).click();await changed('/services','E2E Service',x=>x.isActive===true);});
 await check('Medicines / Add / Cancel',async()=>{await go('pharmacy/medicines');await btn('Add medicine').click();await btn('Cancel').click();await btn('Save medicine').waitFor({state:'hidden'});});
 await check('Medicines / Save',async()=>{
  await go('pharmacy/medicines');await btn('Add medicine').click();const dialog=page.getByRole('dialog');
  for(const [label,val] of [['Medicine code','E2E-MED'],['Medicine name','E2E Medicine'],['Generic name','Test consumable'],['HSN code','3004'],['MRP (₹)','120'],['Selling price including tax (₹)','100'],['GST rate (%)','18']])await dialog.getByLabel(label,{exact:true}).fill(val);
  await btn('Save medicine',dialog).click();await changed('/pharmacy/catalogue','E2E Medicine',x=>x.defaultSellingPricePaise===10000);
 });
 await check('Medicines / Edit / Update',async()=>{await go('pharmacy/medicines');await row('E2E Medicine').getByRole('button',{name:'Edit',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('Selling price including tax (₹)',{exact:true}).fill('110');await btn('Update medicine',dialog).click();await changed('/pharmacy/catalogue','E2E Medicine',x=>x.defaultSellingPricePaise===11000);});
 await check('Patients / Register and persisted UHID',async()=>{await go('patients/form');await page.getByPlaceholder('e.g., Aarav Sharma').fill('E2E Patient');await page.getByPlaceholder('10-15 digit mobile (e.g., 9876543210)').fill('9000000002');await btn('Register Patient & Generate UHID').click();await page.waitForURL(/\/clinic\/patients\/[a-f0-9]{24}$/);patientId=page.url().split('/').at(-1);const p=await api('/patients/'+patientId);assert.equal(p.name,'E2E Patient');assert.ok(p.uhid);});
 await check('Patients / Edit / Save',async()=>{await go('patients/'+requireValue(patientId,'patient'));await page.getByRole('link',{name:'Edit patient',exact:true}).click();await page.getByPlaceholder('e.g., Aarav Sharma').fill('E2E Patient Updated');await btn('Save Patient Changes').click();await page.waitForURL('**/clinic/patients/'+patientId);assert.equal((await api('/patients/'+patientId)).name,'E2E Patient Updated');});
 await check('Create Bill / services + medicines / plus minus remove / pay later / save',async()=>{
  await go('billing/invoice/new?patientId='+requireValue(patientId,'patient'));
  await text('E2E Patient Updated').waitFor();await btn('Services').click();await page.getByRole('button',{name:/E2E Service/}).click();await btn('Medicines').click();await page.getByRole('button',{name:/E2E Medicine/}).click();
  const med=row('E2E Medicine');await btn('Increase quantity',med).click();assert.equal(await med.getByLabel('Quantity E2E Medicine').inputValue(),'2');await btn('Decrease quantity',med).click();await btn('Remove E2E Medicine',med).click();await btn('Medicines').click();await page.getByRole('button',{name:/E2E Medicine/}).click();
  await btn('Pay later').click();await btn('Save bill').click();await page.getByRole('link',{name:'View all bills'}).waitFor();await page.getByRole('link',{name:'View all bills'}).click();await row('E2E Patient Updated').waitFor();const href=await row('E2E Patient Updated').locator('a').first().getAttribute('href');invoiceId=href.split('/').at(-1);const bill=await api('/billing/'+invoiceId);assert.equal(bill.invoiceType,'mixed');assert.equal(bill.taxTotalPaise,0);assert.equal(bill.grandTotalPaise,71000);assert.equal(bill.isLocked,true);
 });
 await check('All Bills / download A5 PDF',async()=>{await go('billing');const target=page.locator('main tr').filter({hasText:'E2E Patient Updated'}).first();await target.waitFor();const pending=page.waitForEvent('download');pending.catch(()=>{});await btn('PDF',target).click();const d=await pending;assert.match(d.suggestedFilename(),/\.pdf$/i);assert.equal(await d.failure(),null);});
 await check('Invoice / Collect payment / confirmed cash',async()=>{await go('billing/invoice/'+requireValue(invoiceId,'invoice'));await btn('Collect payment').click();await btn('Confirm').click();for(let i=0;i<8;i++){if((await api('/billing/'+invoiceId)).status==='paid')return;await page.waitForTimeout(500);}throw Error('Invoice did not become paid');});
 await check('Payments / receipt download',async()=>{await go('billing/payments');await row('E2E Patient Updated').waitFor();const pending=page.waitForEvent('download');pending.catch(()=>{});await btn('Print (A5)',row('E2E Patient Updated')).click();const d=await pending;assert.match(d.suggestedFilename(),/\.pdf$/i);assert.equal(await d.failure(),null);});
 await check('Reports / Apply / CSV',async()=>{await go('reports');await btn('Apply').click();const pending=page.waitForEvent('download');pending.catch(()=>{});await btn('Export CSV').click();assert.match((await pending).suggestedFilename(),/\.csv$/i);});
 await check('Reports / Excel export',async()=>{const pending=page.waitForEvent('download');pending.catch(()=>{});await btn('Excel').click();assert.match((await pending).suggestedFilename(),/\.xlsx$/i);});
 await check('Reports / PDF export',async()=>{await download('Download PDF');});

 await check('Users / Add / Cancel',async()=>{await go('users');await btn('Add Staff Member').click();await btn('Cancel').click();await btn('Create Account').waitFor({state:'hidden'});});
 await check('Users / Create account',async()=>{await go('users');await btn('Add Staff Member').click();await page.getByPlaceholder('e.g. Priya Sharma').fill('E2E Staff');await page.getByPlaceholder('staff@clinic.com').fill('e2e-staff@example.test');await page.getByPlaceholder('9876543210',{exact:true}).fill('9000000003');await page.getByPlaceholder('Minimum 8 characters').fill('TestOnly!2345');await btn('Create Account').click();await changed('/users','E2E Staff',x=>x.isActive===true);});
 await check('Users / Edit / Update',async()=>{await go('users');await row('E2E Staff').getByRole('button',{name:'Edit',exact:true}).click();await page.getByPlaceholder('e.g. Priya Sharma').fill('E2E Staff Updated');await btn('Update Staff').click();await changed('/users','E2E Staff Updated',x=>x.isActive===true);});
 await check('Users / deactivate',async()=>{await go('users');await row('E2E Staff Updated').getByRole('button',{name:'Active',exact:true}).click();await changed('/users','E2E Staff Updated',x=>x.isActive===false);});
 await check('Users / activate',async()=>{await go('users');await row('E2E Staff Updated').getByRole('button',{name:'Inactive',exact:true}).click();await changed('/users','E2E Staff Updated',x=>x.isActive===true);});
 await check('Settings / Save profile',async()=>{await go('settings');await page.getByLabel('Clinic name',{exact:true}).fill('E2E Clinic Updated');const saved=page.waitForResponse(r=>r.url().endsWith('/settings/profile')&&r.request().method()==='PATCH');await btn('Save profile').click();assert.ok((await saved).ok());assert.equal((await api('/settings/profile')).name,'E2E Clinic Updated');});
 await check('Settings / invoice numbering / save',async()=>{await go('settings');await btn('Invoice numbering').click();await page.getByLabel('Prefix',{exact:true}).fill('TEST');const saved=page.waitForResponse(r=>r.url().includes('/settings/')&&r.request().method()==='PATCH');await btn('Save numbering').click();assert.ok((await saved).ok());assert.equal((await api('/settings/numbering')).prefix,'TEST');});
 await check('Settings / Add expense category',async()=>{await go('settings');await btn('Expense categories').click();await page.getByLabel('Code',{exact:true}).fill('E2ECAT');await page.getByLabel('Name',{exact:true}).fill('E2E Category');await btn('Add category').click();await changed('/expenses/categories/all','E2E Category',x=>x.code==='E2ECAT');});
 await check('Settings / Edit expense category',async()=>{await go('settings');await btn('Expense categories').click();await row('E2E Category').getByRole('button',{name:'Edit',exact:true}).click();await page.getByLabel('Name',{exact:true}).fill('E2E Category Updated');await btn('Update category').click();await changed('/expenses/categories/all','E2E Category Updated',x=>x.code==='E2ECAT');});
 await check('Expenses / record expense',async()=>{await go('expenses');const form=page.locator('main form').first();await form.getByRole('option',{name:'E2E Category Updated'}).waitFor({state:'attached'});await form.getByLabel('Category').selectOption({label:'E2E Category Updated'});await form.getByLabel('Description').fill('E2E Expense');await form.getByLabel('Amount (₹)').fill('100');await btn('Record expense',form).click();await row('E2E Expense').waitFor();});
 await check('Expenses / Edit and save',async()=>{await go('expenses');await btn('Edit',row('E2E Expense')).click();const form=page.locator('main form').first();await form.getByLabel('Amount (₹)').fill('125');await btn('Save changes',form).click();await row('E2E Expense').getByText('₹125.00',{exact:true}).waitFor();});
 await check('Expenses / Approve',async()=>{await go('expenses');await btn('Approve',row('E2E Expense')).click();await row('E2E Expense').getByText('approved',{exact:true}).waitFor();});
 await check('Expenses / Record actual payment',async()=>{await go('expenses');await btn('Record actual payment',row('E2E Expense')).click();await btn('Confirm paid').click();await row('E2E Expense').getByText('paid',{exact:true}).waitFor();});
 await check('Recurring expenses / Add reminder',async()=>{await go('expenses');const form=page.locator('form').filter({has:btn('Add reminder')});await form.getByRole('option',{name:'E2E Category Updated'}).waitFor({state:'attached'});await form.getByLabel('Category').selectOption({label:'E2E Category Updated'});await form.getByLabel('Reminder title').fill('E2E Reminder');await form.getByLabel('Expected amount (₹)').fill('50');await btn('Add reminder',form).click();await row('E2E Reminder').waitFor();});
 await check('Recurring expenses / Pause',async()=>{await go('expenses');await btn('Pause',row('E2E Reminder')).click();await row('E2E Reminder').getByText('Paused',{exact:true}).waitFor();});
 await check('Recurring expenses / Resume',async()=>{await go('expenses');await btn('Resume',row('E2E Reminder')).click();await row('E2E Reminder').getByText('Active',{exact:true}).waitFor();});
 await check('Advances / Record received advance',async()=>{await go('billing/advances');await page.getByPlaceholder('Name, mobile or UHID').fill('E2E Patient Updated');await page.locator('main select').first().locator('option[value="'+requireValue(patientId,'patient')+'"]').waitFor({state:'attached'});await page.locator('main select').first().selectOption(patientId);await page.getByLabel('Amount (₹)').fill('50');await btn('Record received advance').click();await btn('Download A5 receipt').waitFor();assert.equal((await api('/payments/advance/balance?patientId='+patientId)).totalBalancePaise,5000);});
 await check('Advances / Download receipt',async()=>{await download('Download A5 receipt');});
 await check('Cash closing / Open counter',async()=>{await go('billing/day-closing');await page.getByLabel('Counter',{exact:true}).fill('E2E Drawer');await page.getByLabel('Opening cash (₹)').fill('100');await btn('Open counter').click();await btn('Close drawer').waitFor();});
 await check('Cash closing / Close drawer',async()=>{await page.getByLabel('Actual counted cash (₹)').fill('100');await btn('Close drawer').click();await btn('Confirm reconciliation').waitFor();});
 await check('Cash closing / Reconcile',async()=>{await btn('Confirm reconciliation').click();await page.getByText(/Expected.*Actual.*Difference/).first().waitFor();});
 await check('Refunds / Request refund',async()=>{await go('billing/refunds');await btn('Request refund').click();const d=page.getByRole('dialog');const paid=await api('/billing/'+requireValue(invoiceId,'invoice'));assert.equal(paid.status,'paid');await d.getByRole('textbox',{name:'Search refundable invoices'}).fill(paid.invoiceNumber);await d.getByRole('combobox',{name:'Invoice',exact:true}).locator('option[value="'+invoiceId+'"]').waitFor({state:'attached'});await d.getByRole('combobox',{name:'Invoice',exact:true}).selectOption(invoiceId);await d.getByLabel('Refund amount (₹)').fill('10');await d.getByLabel('Reason').fill('E2E test refund');await btn('Submit request',d).click();await row('E2E test refund').waitFor();});
 await check('Refunds / Approve',async()=>{await go('billing/refunds');await btn('Approve',row('E2E test refund')).click();await row('E2E test refund').getByText('approved',{exact:true}).waitFor();});
 await check('Refunds / Record refund paid',async()=>{await go('billing/refunds');await btn('Record refund paid',row('E2E test refund')).click();await row('E2E test refund').getByText('completed',{exact:true}).waitFor();const bill=await api('/billing/'+invoiceId);assert.equal(bill.refundedAmountPaise,1000);assert.equal(bill.outstandingAmountPaise,1000);});
 await check('Browser runtime errors',async()=>assert.deepEqual(errors,[]));
 await check('Unexpected same-origin HTTP errors',async()=>assert.deepEqual(networkErrors,[]));
}finally{
 writeFileSync('e2e-results.json',JSON.stringify(results,null,2));await browser.close();
 const failed=results.filter(r=>r.status!=='PASS');console.log('RESULT',results.length-failed.length+'/'+results.length,'passed');if(failed.length)process.exitCode=1;
}
