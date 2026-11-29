import * as React from 'react';
import {
  MessageSquare,
  Share2,
  Download,
  Copy,
  Check,
  Globe,
  ExternalLink,
  Phone,
  FileText
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useClinicStore } from '@/stores/clinicStore';
import { formatPaise } from '@/utils/formatters';

export interface WhatsAppShareData {
  patientName: string;
  patientMobile?: string;
  invoiceNumber?: string;
  receiptNumber?: string;
  totalAmountPaise?: number;
  paidAmountPaise?: number;
  dueAmountPaise?: number;
  date?: string;
  type?: 'invoice' | 'receipt' | 'due_reminder';
}

interface WhatsAppShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: WhatsAppShareData | null;
  onDownloadA5Pdf?: () => void;
}

export function WhatsAppShareModal({
  isOpen,
  onClose,
  data,
  onDownloadA5Pdf
}: WhatsAppShareModalProps) {
  const { clinicName } = useClinicStore();

  const [mobileNumber, setMobileNumber] = React.useState('');
  const [language, setLanguage] = React.useState<'en' | 'hi'>('en');
  const [templateType, setTemplateType] = React.useState<'invoice' | 'receipt' | 'due_reminder'>('invoice');
  const [customMessage, setCustomMessage] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [autoDownloadA5, setAutoDownloadA5] = React.useState(true);

  React.useEffect(() => {
    if (data) {
      // Clean mobile number (strip +91, 0, non-digits)
      let clean = (data.patientMobile || '').replace(/\D/g, '');
      if (clean.startsWith('91') && clean.length === 12) {
        clean = clean.slice(2);
      } else if (clean.startsWith('0') && clean.length === 11) {
        clean = clean.slice(1);
      }
      setMobileNumber(clean);
      setTemplateType(data.type || 'invoice');
    }
  }, [data]);

  // Generate Message
  React.useEffect(() => {
    if (!data) return;

    const patient = data.patientName || 'Patient';
    const clinic = clinicName || 'Our Clinic';
    const total = data.totalAmountPaise !== undefined ? `₹${Math.round(data.totalAmountPaise / 100).toLocaleString('en-IN')}` : '₹0';
    const paid = data.paidAmountPaise !== undefined ? `₹${Math.round(data.paidAmountPaise / 100).toLocaleString('en-IN')}` : '₹0';
    const due = data.dueAmountPaise !== undefined ? `₹${Math.round(data.dueAmountPaise / 100).toLocaleString('en-IN')}` : '₹0';
    const billNum = data.invoiceNumber || data.receiptNumber || 'BILL';
    const billDate = data.date ? new Date(data.date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');

    let text = '';

    if (templateType === 'invoice') {
      if (language === 'en') {
        text = `Dear ${patient},\n\nThank you for visiting ${clinic}.\nYour bill #${billNum} for ${total} dated ${billDate} has been generated.\nAmount Paid: ${paid}\nBalance Due: ${due}\n\nFor any questions, please contact our front desk.\nWish you good health!\n— ${clinic}`;
      } else {
        text = `नमस्ते ${patient},\n\n${clinic} में आने के लिए धन्यवाद।\nआपका बिल #${billNum} राशि ${total} (दिनांक: ${billDate}) तैयार हो चुका है।\nजमा राशि: ${paid}\nशेष बकाया राशि: ${due}\n\nकिसी भी सहायता के लिए संपर्क करें।\nआपके उत्तम स्वास्थ्य की कामना!\n— ${clinic}`;
      }
    } else if (templateType === 'receipt') {
      if (language === 'en') {
        text = `Dear ${patient},\n\nPayment confirmation from ${clinic}.\nReceipt #${billNum}\nAmount Received: ${paid}\nDate: ${billDate}\nRemaining Balance: ${due}\n\nThank you for choosing ${clinic}!`;
      } else {
        text = `नमस्ते ${patient},\n\n${clinic} से भुगतान पावती।\nरसीद संख्या: #${billNum}\nप्राप्त राशि: ${paid}\nदिनांक: ${billDate}\nशेष बकाया: ${due}\n\n${clinic} चुनने के लिए धन्यवाद!`;
      }
    } else {
      // Due Reminder
      if (language === 'en') {
        text = `Dear ${patient},\n\nThis is a friendly reminder from ${clinic} regarding outstanding balance of ${due} for bill #${billNum}.\n\nPlease clear the balance at your earliest convenience via UPI, Cash, or Card.\n\nThank you,\n${clinic}`;
      } else {
        text = `नमस्ते ${patient},\n\n${clinic} की ओर से बिल #${billNum} की शेष बकाया राशि ${due} के संबंध में विनम्र सूचना।\n\nकृपया सुविधा अनुसार UPI, कैश या कार्ड द्वारा भुगतान करें।\n\nधन्यवाद,\n${clinic}`;
      }
    }

    setCustomMessage(text);
  }, [data, language, templateType, clinicName]);

  const isValidIndianNumber = (num: string) => {
    return /^[6-9]\d{9}$/.test(num);
  };

  const handleShareWhatsApp = () => {
    const clean = mobileNumber.replace(/\D/g, '');
    const phoneWithCountry = clean.length === 10 ? `91${clean}` : clean;
    const url = `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(customMessage)}`;

    if (autoDownloadA5 && onDownloadA5Pdf) {
      onDownloadA5Pdf();
    }

    window.open(url, '_blank', 'noopener,noreferrer');
    onClose();
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(customMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-success/10 text-success flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-ink">
                Share Bill via WhatsApp
              </DialogTitle>
              <DialogDescription className="text-xs">
                Direct WhatsApp link (`wa.me`) with bilingual templates & A5 bill download.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Mobile & Language Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-ink flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-ink-muted" />
                Patient Mobile Number (+91)
              </label>
              <Input
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="10-digit mobile number"
                className={`text-xs ${
                  mobileNumber && !isValidIndianNumber(mobileNumber) ? 'border-danger' : ''
                }`}
              />
              {mobileNumber && !isValidIndianNumber(mobileNumber) && (
                <p className="text-[10px] text-danger">Enter valid 10-digit Indian mobile number</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-ink flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-ink-muted" />
                Message Language
              </label>
              <Select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'hi', label: 'हिंदी (Hindi)' }
                ]}
              />
            </div>
          </div>

          {/* Template Type Row */}
          <div className="space-y-1">
            <label className="font-semibold text-ink">Message Template</label>
            <Select
              value={templateType}
              onChange={(e) => setTemplateType(e.target.value as any)}
              options={[
                { value: 'invoice', label: '1. Bill / Invoice Share Template' },
                { value: 'receipt', label: '2. Payment Receipt Confirmation' },
                { value: 'due_reminder', label: '3. Pending Due Payment Reminder' }
              ]}
            />
          </div>

          {/* Message Preview */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="font-semibold text-ink">Message Text (Editable Preview)</label>
              <button
                onClick={copyToClipboard}
                className="text-[11px] text-primary hover:underline flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
            </div>
            <textarea
              rows={6}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full p-3 rounded-lg border border-border bg-background text-ink text-xs focus:outline-none focus:ring-1 focus:ring-primary font-sans leading-relaxed"
            />
          </div>

          {/* Auto Download Option */}
          {onDownloadA5Pdf && (
            <label className="flex items-center gap-2 cursor-pointer select-none text-ink text-xs">
              <input
                type="checkbox"
                checked={autoDownloadA5}
                onChange={(e) => setAutoDownloadA5(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary"
              />
              <span>Also download A5 Portrait PDF Bill (148 × 210 mm) to attach in WhatsApp chat</span>
            </label>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} size="sm">
            Cancel
          </Button>
          <Button
            onClick={handleShareWhatsApp}
            disabled={!isValidIndianNumber(mobileNumber) || !customMessage.trim()}
            size="sm"
            className="bg-[#25D366] hover:bg-[#1EBE5D] text-white gap-1.5 shadow-sm font-semibold"
          >
            <Share2 className="w-4 h-4" />
            Open in WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
