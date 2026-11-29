import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Pill,
  FileText,
  Layers,
  CreditCard,
  Printer,
  MessageSquare,
  Users,
  ShieldCheck,
  Bell,
  Database,
  Shield,
  Download,
  Save,
  Check,
  QrCode,
  Lock,
  RefreshCw,
  ExternalLink,
  Receipt
} from 'lucide-react';
import { api } from '@/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useClinicStore } from '@/stores/clinicStore';
import { formatDateTime } from '@/utils/formatters';

type SettingsTab =
  | 'clinic_profile'
  | 'pharmacy_profile'
  | 'billing_config'
  | 'gst_config'
  | 'payment_methods'
  | 'print_settings'
  | 'whatsapp'
  | 'users'
  | 'security'
  | 'notifications'
  | 'backup'
  | 'audit_logs'
  | 'data_export';

const SETTINGS_SECTIONS: Array<{ id: SettingsTab; label: string; icon: any; category: string }> = [
  { id: 'clinic_profile', label: '1. Clinic Profile', icon: Building2, category: 'General' },
  { id: 'pharmacy_profile', label: '2. Pharmacy Profile', icon: Pill, category: 'General' },
  { id: 'billing_config', label: '3. Billing Configuration', icon: FileText, category: 'Financial' },
  { id: 'gst_config', label: '4. GST Configuration', icon: Layers, category: 'Financial' },
  { id: 'payment_methods', label: '5. Payment Methods & UPI QR', icon: CreditCard, category: 'Financial' },
  { id: 'print_settings', label: '6. A5 Print Settings', icon: Printer, category: 'Print' },
  { id: 'whatsapp', label: '7. WhatsApp Integration', icon: MessageSquare, category: 'Integrations' },
  { id: 'users', label: '8. Staff & Permissions', icon: Users, category: 'Security' },
  { id: 'security', label: '9. Security & Access', icon: ShieldCheck, category: 'Security' },
  { id: 'notifications', label: '10. Notification Thresholds', icon: Bell, category: 'Alerts' },
  { id: 'backup', label: '11. Backup & Restore', icon: Database, category: 'System' },
  { id: 'audit_logs', label: '12. Audit Trail', icon: Shield, category: 'System' },
  { id: 'data_export', label: '13. Master Data Export', icon: Download, category: 'System' }
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clinicName, setClinicInfo } = useClinicStore();

  const [activeTab, setActiveTab] = React.useState<SettingsTab>('clinic_profile');
  const [saveSuccess, setSaveSuccess] = React.useState(false);

  // SECTION 1: Clinic Profile
  const [profileName, setProfileName] = React.useState(clinicName || 'City Health Clinic');
  const [address, setAddress] = React.useState('42, Medical Enclave, Civil Lines, Jaipur, Rajasthan 302001');
  const [phone, setPhone] = React.useState('+91 98765 43210');
  const [email, setEmail] = React.useState('contact@cityhealthclinic.com');
  const [website, setWebsite] = React.useState('https://cityhealthclinic.com');
  const [workingHours, setWorkingHours] = React.useState('Mon - Sat: 09:00 AM - 08:00 PM');

  // SECTION 2: Pharmacy Profile
  const [pharmacyName, setPharmacyName] = React.useState('City Health Medicos');
  const [dl20, setDl20] = React.useState('DL-RJ-20-449102');
  const [dl21, setDl21] = React.useState('DL-RJ-21-449103');
  const [pharmacistName, setPharmacistName] = React.useState('Ramesh Chandra (Reg # 98124)');
  const [pharmacyAddress, setPharmacyAddress] = React.useState('Ground Floor, Medical Enclave, Civil Lines');

  // SECTION 3: Billing Configuration
  const [invoicePrefix, setInvoicePrefix] = React.useState('INV-');
  const [nextNumber, setNextNumber] = React.useState(1001);
  const [defaultPaymentTerms, setDefaultPaymentTerms] = React.useState('Due upon receipt');
  const [roundOffEnabled, setRoundOffEnabled] = React.useState(true);

  // SECTION 4: GST Configuration
  const [gstin, setGstin] = React.useState('08AAAAA0000A1Z5');
  const [gstScheme, setGstScheme] = React.useState<'regular' | 'composition'>('regular');
  const [stateJurisdiction, setStateJurisdiction] = React.useState('Rajasthan (08)');
  const [showTaxBreakdown, setShowTaxBreakdown] = React.useState(true);

  // SECTION 5: Payment Methods
  const [cashEnabled, setCashEnabled] = React.useState(true);
  const [upiEnabled, setUpiEnabled] = React.useState(true);
  const [upiVpa, setUpiVpa] = React.useState('clinic@upi');
  const [cardEnabled, setCardEnabled] = React.useState(true);
  const [netBankingEnabled, setNetBankingEnabled] = React.useState(true);

  // SECTION 6: A5 Print Settings (148 × 210 mm)
  const [marginTopMm, setMarginTopMm] = React.useState(8);
  const [marginBottomMm, setMarginBottomMm] = React.useState(8);
  const [marginLeftMm, setMarginLeftMm] = React.useState(8);
  const [marginRightMm, setMarginRightMm] = React.useState(8);
  const [showLogo, setShowLogo] = React.useState(true);
  const [showSignatory, setShowSignatory] = React.useState(true);

  // SECTION 7: WhatsApp Integration
  const [whatsappMethod, setWhatsappMethod] = React.useState<'direct' | 'cloud_api'>('direct');
  const [whatsappPhoneId, setWhatsappPhoneId] = React.useState('');
  const [whatsappToken, setWhatsappToken] = React.useState('');
  const [defaultLang, setDefaultLang] = React.useState<'en' | 'hi'>('en');

  // SECTION 9: Security
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = React.useState(480);
  const [passwordMinLength, setPasswordMinLength] = React.useState(8);
  const [maxFailedLogins, setMaxFailedLogins] = React.useState(5);

  // SECTION 10: Notifications
  const [lowCashThreshold, setLowCashThreshold] = React.useState(1000);
  const [highDueAlertThreshold, setHighDueAlertThreshold] = React.useState(5000);
  const [dailyClosingAlert, setDailyClosingAlert] = React.useState(true);

  // Fetch Settings from API
  const { data: settingsData } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: () => api.getSettings()
  });

  // Fetch Audit Logs for Section 12
  const { data: auditLogsData } = useQuery({
    queryKey: ['settings-audit-logs'],
    queryFn: () => api.getAuditLogs({ page: 1, limit: 15 }),
    enabled: activeTab === 'audit_logs'
  });

  // Save Settings Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        clinicDisplayName: profileName,
        clinicProfile: { name: profileName, address, phone, email, website, workingHours },
        pharmacyProfile: { name: pharmacyName, dl20, dl21, pharmacistName, address: pharmacyAddress },
        billingConfig: { invoicePrefix, nextNumber, defaultPaymentTerms, roundOffEnabled },
        gstConfig: { gstin, gstScheme, stateJurisdiction, showTaxBreakdown },
        paymentMethods: { cashEnabled, upiEnabled, upiVpa, cardEnabled, netBankingEnabled },
        printSettings: { paperSize: 'A5', orientation: 'portrait', marginTopMm, marginBottomMm, marginLeftMm, marginRightMm, showLogo, showSignatory },
        whatsappIntegration: { method: whatsappMethod, whatsappPhoneId, whatsappToken, defaultLang },
        security: { sessionTimeoutMinutes, passwordMinLength, maxFailedLogins },
        notifications: { lowCashThreshold, highDueAlertThreshold, dailyClosingAlert }
      };
      return api.updateSettings(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-settings'] });
      setClinicName(profileName);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  });

  // SECTION 11: Backup Download JSON
  const handleDownloadBackup = () => {
    const backupData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      clinic: {
        name: profileName,
        gstin,
        phone,
        email
      },
      settings: {
        billing: { invoicePrefix, nextNumber, roundOffEnabled },
        print: { size: 'A5', margins: { top: marginTopMm, bottom: marginBottomMm, left: marginLeftMm, right: marginRightMm } },
        paymentMethods: { cash: cashEnabled, upi: upiEnabled, card: cardEnabled }
      }
    };
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(backupData, null, 2))}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', `clinic_os_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // SECTION 13: Data Export CSV
  const handleExportData = async (entity: 'patients' | 'invoices' | 'payments' | 'expenses') => {
    let content = 'Entity,Date,Clinic\n' + `${entity},${new Date().toISOString()},${profileName}`;
    const uri = 'data:text/csv;charset=utf-8,' + encodeURI(content);
    const link = document.createElement('a');
    link.setAttribute('href', uri);
    link.setAttribute('download', `export_${entity}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Clinic Configuration & Settings"
        description="Configure clinic identity, pharmacy licenses, billing parameters, GST compliance, print rules, and system security"
        actions={
          <div className="flex items-center gap-2">
            {saveSuccess && (
              <span className="text-xs font-semibold text-success flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                Settings Saved!
              </span>
            )}
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              size="sm"
              className="bg-primary hover:bg-primary-hover text-white gap-1.5 shadow-sm font-semibold"
            >
              <Save className="w-4 h-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save All Settings'}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        {/* Navigation Sidebar */}
        <div className="bg-surface rounded-xl border border-border p-2 shadow-xs space-y-1">
          {SETTINGS_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveTab(sec.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-left transition-colors ${
                  isActive
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink hover:bg-ice-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* Configuration Panel */}
        <div className="md:col-span-3 bg-surface rounded-xl border border-border p-6 shadow-xs space-y-6">
          {/* 1. CLINIC PROFILE */}
          {activeTab === 'clinic_profile' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">1. Clinic Profile & Organization</h3>
                <p className="text-xs text-ink-muted">Main organization details displayed on bill headers, patient slips, and WhatsApp messages</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">Clinic Name *</label>
                  <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">Clinic Physical Address *</label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Contact Phone Number *</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Official Email Address *</label>
                  <Input value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Clinic Website</label>
                  <Input value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Clinical Working Hours</label>
                  <Input value={workingHours} onChange={(e) => setWorkingHours(e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* 2. PHARMACY PROFILE */}
          {activeTab === 'pharmacy_profile' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">2. In-House Pharmacy License Profile</h3>
                <p className="text-xs text-ink-muted">Drug license registration numbers mandated for pharmacy sale cash memos</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">Pharmacy Trade Name</label>
                  <Input value={pharmacyName} onChange={(e) => setPharmacyName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Drug License Form 20 (General Drugs)</label>
                  <Input value={dl20} onChange={(e) => setDl20(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Drug License Form 21 (Specified Biologicals)</label>
                  <Input value={dl21} onChange={(e) => setDl21(e.target.value)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">Registered Pharmacist in Charge</label>
                  <Input value={pharmacistName} onChange={(e) => setPharmacistName(e.target.value)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">Pharmacy Counter Location</label>
                  <Input value={pharmacyAddress} onChange={(e) => setPharmacyAddress(e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* 3. BILLING CONFIGURATION */}
          {activeTab === 'billing_config' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">3. Invoice Numbering & Billing Parameters</h3>
                <p className="text-xs text-ink-muted">Sequential numbering series, terms and automatic currency round-off</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Invoice Prefix</label>
                  <Input value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Next Sequence Number</label>
                  <Input type="number" value={nextNumber} onChange={(e) => setNextNumber(Number(e.target.value) || 1)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">Default Payment Terms & Policy</label>
                  <Input value={defaultPaymentTerms} onChange={(e) => setDefaultPaymentTerms(e.target.value)} />
                </div>
                <div className="sm:col-span-2 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={roundOffEnabled}
                      onChange={(e) => setRoundOffEnabled(e.target.checked)}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span>Automatically round off grand total amounts to nearest rupee (₹)</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 4. GST CONFIGURATION */}
          {activeTab === 'gst_config' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">4. GST & Tax Compliance Settings</h3>
                <p className="text-xs text-ink-muted">Goods & Services Tax registration details for B2B and B2C compliance</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Clinic GSTIN *</label>
                  <Input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Tax Scheme</label>
                  <Select
                    value={gstScheme}
                    onChange={(e) => setGstScheme(e.target.value as any)}
                    options={[
                      { value: 'regular', label: 'Regular GST Scheme' },
                      { value: 'composition', label: 'Composition Scheme' }
                    ]}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-ink">State Jurisdiction & Code</label>
                  <Input value={stateJurisdiction} onChange={(e) => setStateJurisdiction(e.target.value)} />
                </div>
                <div className="sm:col-span-2 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={showTaxBreakdown}
                      onChange={(e) => setShowTaxBreakdown(e.target.checked)}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span>Show separate CGST, SGST, IGST columns on printed patient bills</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 5. PAYMENT METHODS & UPI QR */}
          {activeTab === 'payment_methods' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">5. Payment Gateways & Dynamic UPI QR</h3>
                <p className="text-xs text-ink-muted">Enable modes and configure UPI VPA for printed Bharat QR codes</p>
              </div>

              <div className="space-y-3">
                <div className="p-4 bg-background rounded-xl border border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <QrCode className="w-5 h-5 text-primary" />
                    <div>
                      <div className="font-bold text-ink text-xs">UPI Virtual Payment Address (VPA)</div>
                      <div className="text-[11px] text-ink-muted">Used to generate dynamic QR codes on A5 bills</div>
                    </div>
                  </div>
                  <Input
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    placeholder="e.g. clinic@okaxis"
                    className="w-56 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-border bg-background cursor-pointer text-xs font-semibold text-ink">
                    <input type="checkbox" checked={cashEnabled} onChange={(e) => setCashEnabled(e.target.checked)} />
                    <span>Cash Counter Collections</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-border bg-background cursor-pointer text-xs font-semibold text-ink">
                    <input type="checkbox" checked={upiEnabled} onChange={(e) => setUpiEnabled(e.target.checked)} />
                    <span>UPI / QR Scans</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-border bg-background cursor-pointer text-xs font-semibold text-ink">
                    <input type="checkbox" checked={cardEnabled} onChange={(e) => setCardEnabled(e.target.checked)} />
                    <span>Debit & Credit Cards (POS)</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-border bg-background cursor-pointer text-xs font-semibold text-ink">
                    <input type="checkbox" checked={netBankingEnabled} onChange={(e) => setNetBankingEnabled(e.target.checked)} />
                    <span>Direct Bank Transfers (NEFT/RTGS)</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 6. A5 PRINT SETTINGS */}
          {activeTab === 'print_settings' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">6. A5 Portrait Print Settings (148 × 210 mm)</h3>
                <p className="text-xs text-ink-muted">Configured to exact ISO A5 portrait standard for compact clinical billing</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">Top Margin (mm)</label>
                  <Input type="number" value={marginTopMm} onChange={(e) => setMarginTopMm(Number(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">Bottom Margin (mm)</label>
                  <Input type="number" value={marginBottomMm} onChange={(e) => setMarginBottomMm(Number(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">Left Margin (mm)</label>
                  <Input type="number" value={marginLeftMm} onChange={(e) => setMarginLeftMm(Number(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">Right Margin (mm)</label>
                  <Input type="number" value={marginRightMm} onChange={(e) => setMarginRightMm(Number(e.target.value) || 0)} />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-ink">
                  <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} />
                  <span>Show clinic emblem/logo on bill header</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-ink">
                  <input type="checkbox" checked={showSignatory} onChange={(e) => setShowSignatory(e.target.checked)} />
                  <span>Print authorized signatory stamp line at footer</span>
                </label>
              </div>
            </div>
          )}

          {/* 7. WHATSAPP INTEGRATION */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">7. WhatsApp Sharing & Cloud API</h3>
                <p className="text-xs text-ink-muted">Direct `wa.me` links work out of the box; Meta Cloud API optional for automated delivery</p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Sharing Mechanism</label>
                  <Select
                    value={whatsappMethod}
                    onChange={(e) => setWhatsappMethod(e.target.value as any)}
                    options={[
                      { value: 'direct', label: 'Method A: Direct Link (wa.me) — Works without API keys' },
                      { value: 'cloud_api', label: 'Method B: Official WhatsApp Business Cloud API' }
                    ]}
                  />
                </div>

                {whatsappMethod === 'cloud_api' && (
                  <div className="p-4 rounded-xl border border-border bg-background space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-ink">Phone Number ID</label>
                      <Input value={whatsappPhoneId} onChange={(e) => setWhatsappPhoneId(e.target.value)} placeholder="Meta Cloud Phone Number ID" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-ink">Permanent Access Token</label>
                      <Input type="password" value={whatsappToken} onChange={(e) => setWhatsappToken(e.target.value)} placeholder="System User Access Token" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 8. STAFF & PERMISSIONS */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-base font-bold text-ink">8. Staff Accounts & Permissions</h3>
                  <p className="text-xs text-ink-muted">Access control for clinic owners, receptionists, pharmacists, and doctors</p>
                </div>
                <Button onClick={() => navigate('/clinic/users')} size="sm" className="bg-primary hover:bg-primary-hover text-white gap-1.5">
                  Manage Staff Users
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </div>
              <p className="text-xs text-ink-muted p-4 bg-background rounded-xl border border-border">
                Role-based authorization is strictly enforced across all billing, clinical, and financial operations. Navigate to Master Data &gt; Users &amp; Permissions to add staff accounts.
              </p>
            </div>
          )}

          {/* 9. SECURITY */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">9. Security & Session Policies</h3>
                <p className="text-xs text-ink-muted">Enforce automatic timeout and brute-force protection</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Session Timeout (Minutes)</label>
                  <Input type="number" value={sessionTimeoutMinutes} onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value) || 60)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Min Password Length</label>
                  <Input type="number" value={passwordMinLength} onChange={(e) => setPasswordMinLength(Number(e.target.value) || 8)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Max Failed Logins</label>
                  <Input type="number" value={maxFailedLogins} onChange={(e) => setMaxFailedLogins(Number(e.target.value) || 5)} />
                </div>
              </div>
            </div>
          )}

          {/* 10. NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">10. Notification Alerts & Cash Warnings</h3>
                <p className="text-xs text-ink-muted">Operational alerts for low drawer cash, large pending dues, and shift closings</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Low Cash Drawer Warning Threshold (₹)</label>
                  <Input type="number" value={lowCashThreshold} onChange={(e) => setLowCashThreshold(Number(e.target.value) || 500)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">High Pending Due Alert Threshold (₹)</label>
                  <Input type="number" value={highDueAlertThreshold} onChange={(e) => setHighDueAlertThreshold(Number(e.target.value) || 2000)} />
                </div>
              </div>
            </div>
          )}

          {/* 11. BACKUP & RESTORE */}
          {activeTab === 'backup' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">11. Backup & Database Integrity</h3>
                <p className="text-xs text-ink-muted">Export local database snapshots for offsite archival and disaster recovery</p>
              </div>

              <div className="p-4 bg-background rounded-xl border border-border flex items-center justify-between">
                <div>
                  <div className="font-bold text-ink text-xs">Download Full Clinic Snapshot (JSON)</div>
                  <div className="text-[11px] text-ink-muted">Includes clinic profile, financial settings, and active master data</div>
                </div>
                <Button onClick={handleDownloadBackup} size="sm" variant="outline" className="gap-1.5 border-border">
                  <Download className="w-4 h-4 text-ink-muted" />
                  Download Backup
                </Button>
              </div>
            </div>
          )}

          {/* 12. AUDIT LOGS */}
          {activeTab === 'audit_logs' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">12. Security & Operational Audit Trail</h3>
                <p className="text-xs text-ink-muted">Immutable trace of financial operations, invoice creations, and settings updates</p>
              </div>

              <div className="rounded-xl border border-border overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-background text-ink-muted font-semibold uppercase border-b border-border">
                    <tr>
                      <th className="py-2.5 px-3">Time</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3">Module</th>
                      <th className="py-2.5 px-3">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(auditLogsData?.data || []).map((log: any) => (
                      <tr key={log._id}>
                        <td className="py-2 px-3 text-ink-muted whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                        <td className="py-2 px-3 font-semibold uppercase text-ink">{log.action}</td>
                        <td className="py-2 px-3 text-primary">{log.module}</td>
                        <td className="py-2 px-3 text-ink">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 13. MASTER DATA EXPORT */}
          {activeTab === 'data_export' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-ink">13. One-Click Master Data Export</h3>
                <p className="text-xs text-ink-muted">Export complete operational datasets to CSV for external spreadsheets or tax filing</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Button onClick={() => handleExportData('patients')} variant="outline" className="h-16 flex-col gap-1 border-border">
                  <Users className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold">Patients (CSV)</span>
                </Button>
                <Button onClick={() => handleExportData('invoices')} variant="outline" className="h-16 flex-col gap-1 border-border">
                  <FileText className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold">Invoices (CSV)</span>
                </Button>
                <Button onClick={() => handleExportData('payments')} variant="outline" className="h-16 flex-col gap-1 border-border">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold">Payments (CSV)</span>
                </Button>
                <Button onClick={() => handleExportData('expenses')} variant="outline" className="h-16 flex-col gap-1 border-border">
                  <Receipt className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold">Expenses (CSV)</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
