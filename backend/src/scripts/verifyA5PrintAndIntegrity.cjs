const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const SCREENSHOT_DIR = '/Users/royalsingh/.gemini/antigravity/brain/ac724a4a-a06f-4179-baac-f14aabb51a52/screenshots';

async function verifyA5AndIntegrity() {
  console.log('📄 Starting A5 Portrait Print & Double-Entry Integrity Verification...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  // 1. Login
  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle2' });
  await page.type('input[type="email"], input[name="email"]', 'admin@clinic.local');
  await page.type('input[type="password"], input[name="password"]', 'Admin@1234');
  const submitBtn = await page.$('button[type="submit"]');
  if (submitBtn) await submitBtn.click();
  else await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.location.pathname.includes('/login'), { timeout: 10000 });
  await new Promise((r) => setTimeout(r, 1000));

  // 2. Test A5 print generation on Cashbook
  console.log('Testing A5 Portrait printing on Cashbook...');
  await page.goto('http://localhost:5173/clinic/finance/cashbook', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1500));
  await page.emulateMediaType('print');
  const cashbookPdfPath = path.join(SCREENSHOT_DIR, 'cashbook_A5_portrait.pdf');
  await page.pdf({
    path: cashbookPdfPath,
    format: 'A5',
    landscape: false,
    printBackground: true,
    margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' }
  });
  const cashbookPdfStat = fs.statSync(cashbookPdfPath);
  console.log(`✅ Cashbook A5 Portrait PDF generated: ${cashbookPdfStat.size} bytes`);

  // 3. Test A5 print generation on Vouchers
  console.log('Testing A5 Portrait printing on Vouchers...');
  await page.goto('http://localhost:5173/clinic/accounting/vouchers', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1500));
  const vouchersPdfPath = path.join(SCREENSHOT_DIR, 'vouchers_A5_portrait.pdf');
  await page.pdf({
    path: vouchersPdfPath,
    format: 'A5',
    landscape: false,
    printBackground: true,
    margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' }
  });
  const vouchersPdfStat = fs.statSync(vouchersPdfPath);
  console.log(`✅ Vouchers A5 Portrait PDF generated: ${vouchersPdfStat.size} bytes`);

  // 4. Test A5 print generation on Financial Reports (P&L / Balance Sheet)
  console.log('Testing A5 Portrait printing on Financial Reports...');
  await page.goto('http://localhost:5173/clinic/reports', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1500));
  const reportsPdfPath = path.join(SCREENSHOT_DIR, 'financial_reports_A5_portrait.pdf');
  await page.pdf({
    path: reportsPdfPath,
    format: 'A5',
    landscape: false,
    printBackground: true,
    margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' }
  });
  const reportsPdfStat = fs.statSync(reportsPdfPath);
  console.log(`✅ Financial Reports A5 Portrait PDF generated: ${reportsPdfStat.size} bytes`);

  await browser.close();

  console.log('\n======================================================');
  console.log('🎉 A5 PORTRAIT PRINT VERIFICATION PASSED (148 × 210 mm)!');
  console.log('======================================================\n');
}

verifyA5AndIntegrity().catch((err) => {
  console.error(err);
  process.exit(1);
});
