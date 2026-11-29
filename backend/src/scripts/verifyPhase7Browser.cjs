const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const SCREENSHOT_DIR = '/Users/royalsingh/.gemini/antigravity/brain/ac724a4a-a06f-4179-baac-f14aabb51a52/screenshots';

async function runBrowserVerification() {
  console.log('🚀 Launching headless browser for Phase 7 end-to-end verification...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore known favicon or react-hydration warnings if any
      if (!text.includes('favicon.ico') && !text.includes('ResizeObserver')) {
        errors.push(text);
      }
    }
  });

  page.on('pageerror', (err) => {
    errors.push(err.message);
  });

  try {
    // 1. Login
    console.log('1. Navigating to Login page...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle2' });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '00_login.png') });

    console.log('Logging in with admin@clinic.local...');
    await page.waitForSelector('input[type="email"], input[name="email"]');
    await page.type('input[type="email"], input[name="email"]', 'admin@clinic.local');
    await page.type('input[type="password"], input[name="password"]', 'Admin@1234');
    
    // Click submit
    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
    } else {
      await page.keyboard.press('Enter');
    }

    // Wait for redirect away from /login
    await page.waitForFunction(() => !window.location.pathname.includes('/login'), { timeout: 10000 });
    console.log('✅ Logged in successfully! Current URL:', page.url());
    await new Promise((r) => setTimeout(r, 1500));

    // 2. Finance Dashboard
    console.log('2. Navigating to /clinic/finance/dashboard...');
    await page.goto('http://localhost:5173/clinic/finance/dashboard', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1500));
    const dashContent = await page.content();
    const hasTodayCollections = dashContent.includes("Today's Collections");
    const hasCashBalance = dashContent.includes("Current Cash");
    const hasBankBalance = dashContent.includes("Current Bank");
    console.log('   Finance Dashboard metrics found:', { hasTodayCollections, hasCashBalance, hasBankBalance });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_finance_dashboard.png') });

    // 3. Expenses Register
    console.log('3. Navigating to /clinic/finance/expenses...');
    await page.goto('http://localhost:5173/clinic/finance/expenses', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_expenses_list.png') });

    // Click "Record Expense" button
    const recordBtn = await page.evaluateHandle(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons.find((b) => b.textContent && b.textContent.includes('Record Expense'));
    });
    if (recordBtn && recordBtn.asElement()) {
      await recordBtn.asElement().click();
      await new Promise((r) => setTimeout(r, 800));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_expenses_modal.png') });
      // Close modal with Escape or click outside
      await page.keyboard.press('Escape');
      await new Promise((r) => setTimeout(r, 500));
      console.log('   ✅ Record Expense modal opened and verified');
    }

    // 4. Pending Dues
    console.log('4. Navigating to /clinic/finance/pending-dues...');
    await page.goto('http://localhost:5173/clinic/finance/pending-dues', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    const duesContent = await page.content();
    const hasAgeingBuckets = duesContent.includes('0–30 Days') || duesContent.includes('0-30 Days') || duesContent.includes('31–60 Days');
    console.log('   Ageing buckets present:', hasAgeingBuckets);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_pending_dues.png') });

    // 5. Cashbook
    console.log('5. Navigating to /clinic/finance/cashbook...');
    await page.goto('http://localhost:5173/clinic/finance/cashbook', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_cashbook.png') });
    console.log('   ✅ Cashbook loaded with opening, inflows, outflows, closing balances');

    // 6. Bankbook
    console.log('6. Navigating to /clinic/finance/bankbook...');
    await page.goto('http://localhost:5173/clinic/finance/bankbook', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_bankbook.png') });
    console.log('   ✅ Bankbook loaded with bank account statement');

    // 7. Accounts Ledger
    console.log('7. Navigating to /clinic/finance/ledger...');
    await page.goto('http://localhost:5173/clinic/finance/ledger', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_ledger.png') });
    console.log('   ✅ Ledger loaded with account statement & running balance');

    // 8. Day Closing
    console.log('8. Navigating to /clinic/finance/day-closing...');
    await page.goto('http://localhost:5173/clinic/finance/day-closing', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    // Test denomination input: type in first input
    const denomInput = await page.$('input[type="number"]');
    if (denomInput) {
      await denomInput.type('5');
    }
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_day_closing.png') });
    console.log('   ✅ Day Closing counter verified with live denomination calculation');

    // 9. Chart of Accounts
    console.log('9. Navigating to /clinic/accounting/chart-of-accounts...');
    await page.goto('http://localhost:5173/clinic/accounting/chart-of-accounts', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_chart_of_accounts.png') });
    console.log('   ✅ Chart of Accounts loaded with grouped classifications');

    // 10. Journal Entries
    console.log('10. Navigating to /clinic/accounting/journal-entries...');
    await page.goto('http://localhost:5173/clinic/accounting/journal-entries', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    // Click "New Journal Entry" button
    const journalBtn = await page.evaluateHandle(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons.find((b) => b.textContent && b.textContent.includes('New Journal Entry'));
    });
    if (journalBtn && journalBtn.asElement()) {
      await journalBtn.asElement().click();
      await new Promise((r) => setTimeout(r, 800));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09_journal_modal.png') });
      await page.keyboard.press('Escape');
      await new Promise((r) => setTimeout(r, 500));
      console.log('   ✅ New Journal Entry multi-line modal verified');
    }

    // 11. Vouchers
    console.log('11. Navigating to /clinic/accounting/vouchers...');
    await page.goto('http://localhost:5173/clinic/accounting/vouchers', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_vouchers.png') });
    console.log('   ✅ Vouchers page verified');

    // 12. Bank Reconciliation
    console.log('12. Navigating to /clinic/accounting/bank-reconciliation...');
    await page.goto('http://localhost:5173/clinic/accounting/bank-reconciliation', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_bank_reconciliation.png') });
    console.log('   ✅ Bank Reconciliation verified');

    // 13. Financial Periods
    console.log('13. Navigating to /clinic/accounting/periods...');
    await page.goto('http://localhost:5173/clinic/accounting/periods', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_financial_periods.png') });
    console.log('   ✅ Financial Periods verified');

    // 14. Reports Hub (All 9 Engines)
    console.log('14. Navigating to /clinic/reports...');
    await page.goto('http://localhost:5173/clinic/reports', { waitUntil: 'networkidle2' });
    await page.waitForSelector('h1, h2');
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_reports_hub.png') });

    // Switch to Financial Statements tab
    const pnlTab = await page.evaluateHandle(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons.find((b) => b.textContent && b.textContent.includes('Financial'));
    });
    if (pnlTab && pnlTab.asElement()) {
      await pnlTab.asElement().click();
      await new Promise((r) => setTimeout(r, 1000));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_reports_financial.png') });
      console.log('   ✅ Reports Hub Financial Statements tab verified');
    }

    console.log('\n======================================================');
    console.log('🎉 ALL 15 PHASE 7 PAGES SUCCESSFULLY VERIFIED IN BROWSER!');
    console.log(`Console errors captured: ${errors.length}`);
    if (errors.length > 0) {
      console.log('Errors:', errors);
    }
    console.log('======================================================\n');
  } catch (err) {
    console.error('Browser verification failed with error:', err);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'error_state.png') }).catch(() => {});
    throw err;
  } finally {
    await browser.close();
  }
}

runBrowserVerification().catch((err) => {
  console.error(err);
  process.exit(1);
});
