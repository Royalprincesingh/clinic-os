import puppeteer, { type Browser } from 'puppeteer';
import { config } from '../../config/index.js';
import { InvoiceModel } from '../../modules/billing/model.js';
import { PaymentReceiptModel } from '../../modules/billing/model.js';
import { CreditNoteModel } from '../../modules/billing/model.js';
import { PatientAdvanceModel } from '../../modules/billing/model.js';
import { PrintSettingModel } from '../../modules/billing/model.js';
import { amountInWords } from '@clinic-os/utilities';
import { NotFoundError } from '../../shared/errors.js';
import { createAuditLog } from '../../shared/audit.js';

let browser: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browser) {
    browser = await puppeteer.launch({
      executablePath: config.pdf.puppeteerExecutablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
  }
  return browser;
}

export interface PrintOptions {
  clinicName: string;
  clinicTagline?: string;
  clinicAddress: string;
  clinicPhone: string;
  clinicEmail: string;
  clinicGstin?: string;
  clinicLogoUrl?: string;
  branchName: string;
  documentType: 'invoice' | 'payment_receipt' | 'advance_receipt' | 'credit_note';
  documentTitle: string;
  documentNumber: string;
  documentDate: string;
  patientName: string;
  patientUhid: string;
  patientAge?: string;
  patientGender?: string;
  doctorName?: string;
  visitNumber?: string;
  opdToken?: string;
  items: Array<{
    srNo: number;
    description: string;
    quantity: number;
    rate: number;
    discount?: number;
    tax?: number;
    amount: number;
    hsnSacCode?: string;
  }>;
  subtotal: number;
  totalDiscount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  paymentMode?: string;
  transactionReference?: string;
  amountInWords: string;
  notes?: string;
  termsAndConditions?: string;
  footerNote?: string;
  printSettings?: any;
  receivedBy?: string;
  authorizedBy?: string;
  cancelled?: boolean;
  duplicate?: boolean;
}

function getDefaultPrintSettings(): any {
  return {
    paperSize: 'A5',
    orientation: 'portrait',
    marginTopMm: 8,
    marginBottomMm: 8,
    marginLeftMm: 8,
    marginRightMm: 8,
    fontFamily: 'Inter',
    fontSizePx: 9,
    clinicLogoVisibility: true,
    logoSizeMm: 25,
    logoAlignment: 'left',
    headerVisibility: true,
    footerVisibility: true,
    doctorNameVisibility: true,
    patientAgeVisibility: true,
    tokenVisibility: true,
    taxColumnVisibility: true,
    amountInWordsVisibility: true,
    signatureSectionVisibility: true,
    qrCodeVisibility: true,
    duplicateCopyLabel: false,
    blackAndWhiteMode: false,
    oxfordBlueBranding: true,
    preprintedLetterheadMode: false,
    headerSpacingForPreprintedMm: 0
  };
}

const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,ch=>(({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'} as Record<string,string>)[ch]??ch));
function generateHtml(options: PrintOptions): string {
  const settings = {...getDefaultPrintSettings(),...options.printSettings,paperSize:'A5',orientation:'portrait',fontFamily:'Inter',taxColumnVisibility:true,headerVisibility:true};
  const showTax=Boolean(options.clinicGstin)||options.totalTax>0;
  const isBw = settings.blackAndWhiteMode;
  const primaryColor = settings.oxfordBlueBranding && !isBw ? '#233876' : '#000000';
  const borderColor = isBw ? '#000000' : '#DFE5F0';
  const bgColor = isBw ? '#ffffff' : '#F5F7FC';

  const logoHtml = settings.clinicLogoVisibility && options.clinicLogoUrl && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(options.clinicLogoUrl)
    ? `<img src="${options.clinicLogoUrl}" alt="Clinic Logo" style="width:${settings.logoSizeMm}mm; height:auto;" />`
    : '';

  const documentTitles: Record<string, string> = {
    invoice: 'CONSULTATION INVOICE',
    payment_receipt: 'PAYMENT RECEIPT',
    advance_receipt: 'ADVANCE RECEIPT',
    credit_note: 'CREDIT NOTE'
  };

  const formatMoney = (val: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(val);

  const itemsHtml = options.items.map((item: any, idx: number) => `
    <tr>
      <td class="sr">${item.srNo}</td>
      <td class="desc">${esc(item.description)}${item.hsnSacCode ? `<br><small class="hsn">HSN/SAC: ${esc(item.hsnSacCode)}</small>` : ''}</td>
      <td class="qty">${item.quantity}</td>
      <td class="rate">${formatMoney(item.rate)}</td>
      <td class="disc">${item.discount ? formatMoney(item.discount) : '—'}</td>
      ${showTax ? `<td class="tax">${item.tax ? formatMoney(item.tax) : '—'}</td>` : ''}
      <td class="amt">${formatMoney(item.amount)}</td>
    </tr>
  `).join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(options.documentTitle)}</title>
<style>
  @page {
    size: A5 portrait;
    margin: ${settings.marginTopMm}mm ${settings.marginRightMm}mm ${settings.marginBottomMm}mm ${settings.marginLeftMm}mm;
  }
  @media print {
    .no-print, .sidebar, .navbar, button { display: none !important; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    .invoice-totals { break-inside: avoid; }
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: '${settings.fontFamily}', sans-serif;
    font-size: ${settings.fontSizePx}px;
    color: #172554;
    line-height: 1.4;
    background: #ffffff;
  }
  .invoice-container {
    width: 148mm;
    min-height: 210mm;
    padding: 4mm;
    background: #ffffff;
    position: relative;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 8px;
    border-bottom: 2px solid ${primaryColor};
    padding-bottom: 4px;
  }
  .clinic-info { flex: 1; }
  .clinic-name {
    font-size: 14px;
    font-weight: bold;
    color: ${primaryColor};
    letter-spacing: 0.5px;
  }
  .clinic-tagline { font-size: 9px; color: #64748B; margin-top: 1px; }
  .clinic-address { font-size: 8px; color: #64748B; margin-top: 2px; line-height: 1.3; }
  .clinic-contact { font-size: 8px; color: #64748B; margin-top: 2px; }
  .doc-title { text-align: right; font-size: 13px; font-weight: bold; color: ${primaryColor}; }
  .doc-title .title { font-size: 15px; text-transform: uppercase; letter-spacing: 1px; }
  .doc-number { font-size: 9px; margin-top: 2px; color: #64748B; }
  .divider { height: 1px; background: ${borderColor}; margin: 6px 0; }
  .patient-info {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 8px;
  }
  .patient-info div { flex: 1; }
  .patient-info div strong { color: ${primaryColor}; }
  .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 6px;
    font-size: 8px;
  }
  .items-table th {
    background: ${bgColor};
    color: ${primaryColor};
    padding: 3px 4px;
    text-align: left;
    border: 1px solid ${borderColor};
    font-weight: bold;
    font-size: 7.5px;
    text-transform: uppercase;
  }
  .items-table td {
    padding: 3px 4px;
    border: 1px solid ${borderColor};
    vertical-align: top;
  }
  .items-table tr:nth-child(even) { background: #f8fafc; }
  .totals {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 6px;
    font-size: 8px;
  }
  .totals td {
    padding: 3px 4px;
    border: 1px solid ${borderColor};
  }
  .totals .label { background: ${bgColor}; font-weight: bold; color: ${primaryColor}; width: 45%; }
  .totals .value { text-align: right; width: 55%; }
  .totals .grand-total {
    background: ${primaryColor};
    color: #ffffff;
    font-weight: bold;
    font-size: 10px;
  }
  .amount-in-words {
    font-size: 8px;
    margin-bottom: 6px;
    padding: 4px;
    background: ${bgColor};
    border: 1px solid ${borderColor};
    color: #172554;
  }
  .amount-in-words strong { color: ${primaryColor}; }
  .footer {
    margin-top: 8px;
    font-size: 7px;
    color: #64748B;
    border-top: 1px solid ${borderColor};
    padding-top: 4px;
  }
  .signature-section {
    display: flex;
    justify-content: space-between;
    margin-top: 8px;
    font-size: 8px;
  }
  .signature-box {
    text-align: center;
    width: 45%;
    border-top: 1px solid #000;
    padding-top: 3px;
  }
  .signature-box strong { display: block; margin-top: 18px; color: #172554; }
  .watermark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 40px;
    font-weight: bold;
    color: rgba(220, 38, 38, 0.15);
    z-index: 1;
    pointer-events: none;
    white-space: nowrap;
  }
  .duplicate-label {
    margin-top: 4px;
    font-size: 7px;
    color: #dc2626;
    font-weight: bold;
    text-transform: uppercase;
    text-align: center;
  }
</style>
</head>
<body>
  <div class="invoice-container">
    ${options.cancelled ? `<div class="watermark">CANCELLED</div>` : ''}
    ${options.duplicate ? `<div class="duplicate-label">DUPLICATE COPY</div>` : ''}

    <div class="header">
      <div class="clinic-info">
        ${logoHtml}
        <div class="clinic-name">${esc(options.clinicName)}</div>
        ${options.clinicTagline ? `<div class="clinic-tagline">${esc(options.clinicTagline)}</div>` : ''}
        <div class="clinic-address">${esc(options.clinicAddress)}</div>
        <div class="clinic-contact">M: ${esc(options.clinicPhone)} | E: ${esc(options.clinicEmail)}${options.clinicGstin ? ` | GSTIN: ${esc(options.clinicGstin)}` : ''}</div>
      </div>
      <div class="doc-title">
        <div class="title">${esc(options.documentTitle || documentTitles[options.documentType])}</div>
        <div class="doc-number">No: ${esc(options.documentNumber)}<br>Date: ${esc(options.documentDate)}</div>
      </div>
    </div>

    <div class="divider"></div>

    <div class="patient-info">
      <div><strong>Patient:</strong> ${esc(options.patientName)}</div>
      <div><strong>UHID:</strong> ${esc(options.patientUhid)}</div>
      <div><strong>Age/Gender:</strong> ${esc(options.patientAge || '—')} / ${esc(options.patientGender || '—')}</div>
    </div>
    <div class="patient-info">
      <div><strong>Doctor:</strong> ${esc(options.doctorName || '—')}</div>
      <div><strong>Visit:</strong> ${esc(options.visitNumber || '—')}</div>
      <div><strong>Token:</strong> ${esc(settings.tokenVisibility && options.opdToken ? options.opdToken : '—')}</div>
    </div>

    <div class="divider"></div>

    <table class="items-table">
      <thead>
        <tr>
          <th style="width:5%">Sr</th>
          <th style="width:38%">Particulars</th>
          <th style="width:8%">Qty</th>
          <th style="width:14%">Rate</th>
          <th style="width:12%">Discount</th>${showTax?'<th style="width:12%">Tax</th>':''}
          <th style="width:14%">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <table class="totals">
      <tr><td class="label">Subtotal</td><td class="value">${formatMoney(options.subtotal)}</td></tr>
      <tr><td class="label">Discount</td><td class="value">${formatMoney(options.totalDiscount)}</td></tr>
      ${showTax?`<tr><td class="label">CGST</td><td class="value">${formatMoney(options.cgst)}</td></tr>
      <tr><td class="label">SGST</td><td class="value">${formatMoney(options.sgst)}</td></tr>`:options.documentType==='invoice'?'<tr><td class="label">GST</td><td class="value">Not collected</td></tr>':''}
      ${options.igst > 0 ? `<tr><td class="label">IGST</td><td class="value">${formatMoney(options.igst)}</td></tr>` : ''}
      <tr><td class="label">Round Off</td><td class="value">${formatMoney(options.roundOff)}</td></tr>
      <tr class="grand-total"><td class="label">Grand Total</td><td class="value">${formatMoney(options.grandTotal)}</td></tr>
      <tr><td class="label">Paid Amount</td><td class="value">${formatMoney(options.paidAmount)}</td></tr>
      <tr><td class="label">Balance Due</td><td class="value">${formatMoney(options.balanceDue)}</td></tr>
    </table>

    ${settings.amountInWordsVisibility ? `<div class="amount-in-words"><strong>Amount in Words:</strong> ${esc(options.amountInWords)}</div>` : ''}

    ${options.notes ? `<div style="font-size:7px; margin-bottom:4px; color:#64748B;"><strong>Notes:</strong> ${esc(options.notes)}</div>` : ''}
    ${options.termsAndConditions ? `<div style="font-size:7px; margin-bottom:6px; color:#64748B;"><strong>Terms:</strong> ${esc(options.termsAndConditions)}</div>` : ''}

    <div class="signature-section">
      <div class="signature-box"><strong>Received By</strong></div>
      <div class="signature-box"><strong>Authorized Signatory</strong></div>
    </div>

    <div class="footer">
      ${esc(options.footerNote || 'Computer-generated document.')}<br>
      ${options.documentType.replace(/_/g, ' ').toUpperCase()}
    </div>
  </div>
</body>
</html>
`;
}

export class A5PrintService {
  async generateReportPdf(title:string,period:string,columns:string[],rows:(string|number|null)[][],totals:(number|null)[]):Promise<Buffer>{
    const page=await (await getBrowser()).newPage();
    const cell=(v:unknown)=>esc(typeof v==='number'?v.toLocaleString('en-IN',{maximumFractionDigits:2}):v);
    try{
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on('request',r=>{if(r.url()==='about:blank'||r.url().startsWith('data:'))void r.continue();else void r.abort();});
      const body=rows.map(r=>'<tr>'+r.map(v=>'<td>'+cell(v)+'</td>').join('')+'</tr>').join('');
      const foot=['Total',...totals.slice(1)].map(v=>'<td>'+cell(v)+'</td>').join('');
      await page.setContent('<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font:10px Arial,sans-serif;color:#172554}h1{font-size:19px;color:#233876;margin:0 0 5px}p{color:#64748b}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{padding:6px;border:1px solid #dfe5f0;text-align:left;overflow-wrap:anywhere}th{background:#e6edfc}thead{display:table-header-group}tr{break-inside:avoid}tfoot{font-weight:bold}</style></head><body><h1>'+esc(title)+'</h1><p>'+esc(period)+'</p><table><thead><tr>'+columns.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody><tfoot><tr>'+foot+'</tr></tfoot></table></body></html>',{waitUntil:'domcontentloaded'});
      return Buffer.from(await page.pdf({format:'A4',landscape:true,printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font-size:9px;width:100%;text-align:center;color:#64748b"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',margin:{top:'12mm',right:'10mm',bottom:'15mm',left:'10mm'}}));
    }finally{await page.close();}
  }

  async generateInvoicePdf(options: PrintOptions): Promise<Buffer> {
    const html = generateHtml(options);
    const browser = await getBrowser();
    const page = await browser.newPage();
    try {
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request',r=>{if(r.url().startsWith('data:')||r.url()==='about:blank')void r.continue();else void r.abort();});
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    await page.emulateMediaType('print');

    const pdfOptions: any = {
      format: 'A5',
      printBackground: true,
      margin: {
        top: `${options.printSettings?.marginTopMm ?? 8}mm`,
        right: `${options.printSettings?.marginRightMm ?? 8}mm`,
        bottom: `${options.printSettings?.marginBottomMm ?? 8}mm`,
        left: `${options.printSettings?.marginLeftMm ?? 8}mm`
      }
    };

    const pdf = await page.pdf(pdfOptions);
    return Buffer.from(pdf);
    } finally { await page.close(); }
  }

  async generatePaymentReceiptPdf(options: PrintOptions): Promise<Buffer> {
    return this.generateInvoicePdf({ ...options, documentType: 'payment_receipt' });
  }

  async generateAdvanceReceiptPdf(options: PrintOptions): Promise<Buffer> {
    return this.generateInvoicePdf({ ...options, documentType: 'advance_receipt' });
  }

  async generateCreditNotePdf(options: PrintOptions): Promise<Buffer> {
    return this.generateInvoicePdf({ ...options, documentType: 'credit_note' });
  }

  async getPrintSettings(clinicId: string, branchId?: string) {
    const settings = await PrintSettingModel.findOne({ clinicId, branchId: branchId ?? null, isDefault: true }).lean();
    if (settings) return settings;
    return getDefaultPrintSettings();
  }

  async savePrintSettings(clinicId: string, branchId: string | undefined, settings: any, actorId?: string) {
    return PrintSettingModel.findOneAndUpdate({clinicId,branchId:branchId??null,isDefault:true},{$set:{...settings,paperSize:'A5',orientation:'portrait',updatedBy:actorId},$setOnInsert:{createdBy:actorId}},{upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true});
  }

  async close() {
    if (browser) {
      await browser.close();
      browser = null;
    }
  }
}

export const a5PrintService = new A5PrintService();
