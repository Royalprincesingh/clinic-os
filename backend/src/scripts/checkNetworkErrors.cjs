const puppeteer = require('puppeteer');

async function checkNetworkErrors() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  page.on('response', (res) => {
    if (res.status() >= 400) {
      console.log(`[${res.status()}] ${res.request().method()} ${res.url()}`);
    }
  });

  // Login
  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle2' });
  await page.type('input[type="email"], input[name="email"]', 'admin@clinic.local');
  await page.type('input[type="password"], input[name="password"]', 'Admin@1234');
  const submitBtn = await page.$('button[type="submit"]');
  if (submitBtn) await submitBtn.click();
  else await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.location.pathname.includes('/login'), { timeout: 10000 });
  await new Promise((r) => setTimeout(r, 1000));

  console.log('Visiting /clinic/finance/dashboard...');
  await page.goto('http://localhost:5173/clinic/finance/dashboard', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2000));

  console.log('Visiting /clinic/finance/expenses...');
  await page.goto('http://localhost:5173/clinic/finance/expenses', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2000));

  console.log('Visiting /clinic/reports...');
  await page.goto('http://localhost:5173/clinic/reports', { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2000));

  await browser.close();
}

checkNetworkErrors().catch(console.error);
