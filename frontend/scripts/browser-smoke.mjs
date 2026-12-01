import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const base=(process.env.CLINIC_BASE_URL||'http://localhost:5173').replace(/\/$/,'');
const live=process.env.CLINIC_BROWSER_LIVE==='1';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const runtimeErrors=[];
page.on('pageerror',error=>runtimeErrors.push(error.message));
const waitText=async(text)=>page.getByText(text,{exact:true}).first().waitFor({timeout:15000});
try{
 if(live){
  assert.ok(process.env.CLINIC_TEST_EMAIL&&process.env.CLINIC_TEST_PASSWORD,'Set test account credentials');
  await page.goto(base+'/login');
  await page.locator('input[type=email]').fill(process.env.CLINIC_TEST_EMAIL);
  await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/clinic/**',{timeout:20000});
  const pages=['dashboard','patients','doctors','services','users','billing','billing/invoice/new','billing/payments','billing/pending-dues','billing/refunds','billing/advances','billing/credit-notes','billing/day-closing','pharmacy/medicines','expenses','reports','settings'];
  for(const route of pages){
   await page.goto(base+'/clinic/'+route);
   await page.locator('main h1').first().waitFor({timeout:15000});
   assert.ok(!/Access Restricted|Permission Restricted|encountered an application error/i.test(await page.locator('main').innerText()),route+' restricted or crashed');
   console.log('LIVE route rendered:',route);
  }
 }else{
  await page.addInitScript(()=>localStorage.setItem('clinic-os-auth',JSON.stringify({state:{user:{id:'507f1f77bcf86cd799439011',name:'Test Owner',email:'test@example.test',role:'clinic_owner',clinicId:'507f1f77bcf86cd799439012',tenantId:'507f1f77bcf86cd799439012',branchId:'507f1f77bcf86cd799439013',permissions:[]},accessToken:'test-only-token',isAuthenticated:true},version:0})));
  const fixture={_id:'507f1f77bcf86cd799439014',invoiceNumber:'INV-TEST-001',patientNameSnapshot:'Test Patient',patientUhidSnapshot:'PT-TEST',grandTotalPaise:300000,paidAmountPaise:0,outstandingAmountPaise:300000,status:'draft',isLocked:false,lineItems:[{description:'Consultation'}],createdAt:'2026-11-30T00:00:00Z'};
  const receipt={_id:'507f1f77bcf86cd799439015',paymentNumber:'PAY-TEST-001',patientId:{name:'Test Patient',uhid:'PT-TEST'},paymentMethod:'cash',paymentDate:'2026-11-30T00:00:00Z',amountPaise:50000,status:'captured'};
  await page.route('**/api/v1/**',async route=>{
   const u=new URL(route.request().url()),path=u.pathname.replace(/^.*\/api\/v1/,'');
   const p=Number(u.searchParams.get('page')||1);
   const meta={page:p,limit:20,total:21,totalPages:2,hasNextPage:p===1,hasPrevPage:p>1};
   const data=path==='/billing'?[fixture]:path==='/payments'?[{...receipt,paymentNumber:p===2?'PAY-TEST-021':u.searchParams.get('search')?'PAY-SEARCH':'PAY-TEST-001'}]:path==='/dashboard'?{registeredPatients:1,newPatientsToday:1,invoicesToday:0,revenueToday:0,collectionsToday:0,outstandingDues:0,expensesToday:0,recentBills:[]}:path==='/notifications'?[]:[];
   await route.fulfill({json:{success:true,data,...(['/billing','/payments'].includes(path)?{meta}:{} )}});
  });
  await page.goto(base+'/clinic/billing');
  await waitText('INV-TEST-001');
  assert.equal(await page.getByText('₹NaN').count(),0);
  await page.getByRole('link',{name:'Resume',exact:true}).waitFor();
  for(const width of [1440,1152,960,720,375]){
   await page.setViewportSize({width,height:720});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Page overflow at '+width);
   await page.getByRole('link',{name:'Resume',exact:true}).waitFor();
  }
  await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('button',{name:'Close navigation menu'}).waitFor();
  await page.getByRole('button',{name:'Close navigation menu'}).click();
  await page.setViewportSize({width:1440,height:900});
  await page.goto(base+'/clinic/billing/payments');
  await waitText('PAY-TEST-001');
  const secondPageResponse=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname.endsWith('/payments')&&url.searchParams.get('page')==='2';});
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await secondPageResponse;
  await waitText('PAY-TEST-021');
  await page.getByPlaceholder('Search receipt #, patient, transaction ref...').fill('TEST');
  await waitText('PAY-SEARCH');
  const filtered=page.waitForRequest(req=>new URL(req.url()).searchParams.get('method')==='upi');
  await page.locator('main select').first().selectOption('upi');
  await filtered;
  console.log('MOCK browser checks passed: draft action, responsive width, drawer, payment pagination/search/filter.');
 }
 assert.deepEqual(runtimeErrors,[],'Browser runtime errors');
}finally{await browser.close();}
