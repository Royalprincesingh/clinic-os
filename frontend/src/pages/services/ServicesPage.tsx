import * as React from 'react';
import {useAuth} from '@/hooks/useAuth';
import {PERMISSIONS} from '@clinic-os/permissions';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
  Layers,
  Edit2,
  Tag
} from 'lucide-react';
import { api, type ServiceRecord, type CreateServicePayload } from '@/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';

const CATEGORIES = [
  { value: 'all', label: 'All Categories' },
  { value: 'consultation', label: 'Consultation' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'therapy', label: 'Therapy' },
  { value: 'dressing', label: 'Dressing & Care' },
  { value: 'other', label: 'Other Service' }
];

export default function ServicesPage() {
  const {can}=useAuth();const canWrite=can(PERMISSIONS.SERVICES_MANAGE);
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState('all');
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingService, setEditingService] = React.useState<ServiceRecord | null>(null);

  // Form State
  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');
  const [category, setCategory] = React.useState<'consultation' | 'procedure' | 'therapy' | 'dressing' | 'other'>('consultation');
  const [price, setPrice] = React.useState<number | ''>(500);
  const [taxPercent, setTaxPercent] = React.useState<number | ''>(0);
  const [durationMinutes, setDurationMinutes] = React.useState<number>(15);
  const [errorMessage, setErrorMessage] = React.useState('');

  const { data: servicesData, isLoading,isError,error,refetch } = useQuery({
    queryKey: ['services-list', search, selectedCategory],
    queryFn: () =>
      api.listServices({
        search: search.trim() || undefined,
        category: selectedCategory === 'all' ? undefined : selectedCategory,
        limit: 100
      })
  });

  const services = servicesData?.data || [];

  const saveMutation = useMutation({
    mutationFn: async () => {
      setErrorMessage('');
      const payload: CreateServicePayload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        category,
        basePricePaise: Math.round((Number(price) || 0) * 100),
        taxRateBps: Math.round((Number(taxPercent) || 0) * 100),
        isTaxInclusive: false
      };

      if (editingService) {
        return api.updateService(editingService._id, payload);
      } else {
        return api.createService(payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services-list'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to save service');
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (svc: ServiceRecord) => {
      return api.updateService(svc._id, { isActive: !svc.isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services-list'] });
    }
  });

  const resetForm = () => {
    setEditingService(null);
    setCode('');
    setName('');
    setCategory('consultation');
    setPrice(500);
    setTaxPercent(0);
    setDurationMinutes(15);
    setErrorMessage('');
  };

  const openAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (svc: ServiceRecord) => {
    setEditingService(svc);
    setCode(svc.code);
    setName(svc.name);
    setCategory(svc.category as any);
    setPrice(svc.basePricePaise ? Math.round(svc.basePricePaise / 100) : 500);
    setTaxPercent(svc.taxRateBps ? svc.taxRateBps / 100 : 0);
    setDurationMinutes(15);
    setErrorMessage('');
    setIsModalOpen(true);
  };

  const totalServices = services.length;
  const activeServices = services.filter((s) => s.isActive !== false).length;
  const totalConsultations = services.filter((s) => s.category === 'consultation').length;
  const totalProcedures = services.filter((s) => s.category === 'procedure').length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Services Master"
        description="Configure clinical consultation packages, diagnostic procedures, treatments and standard pricing"
        actions={canWrite?
          <Button
            onClick={openAddModal}
            className="bg-primary hover:bg-primary-hover text-white shadow-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Service
          </Button>:undefined
        }
      />
      {isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error.message} <button className="underline" onClick={()=>void refetch()}>Retry</button></p>}
      {toggleStatusMutation.isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{toggleStatusMutation.error.message}</p>}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-semibold">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Total Services</p>
              <h3 className="text-2xl font-bold text-ink">{totalServices}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-success/10 text-success flex items-center justify-center font-semibold">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Active Services</p>
              <h3 className="text-2xl font-bold text-success">{activeServices}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center font-semibold">
              <Tag className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Consultations</p>
              <h3 className="text-2xl font-bold text-ink">{totalConsultations}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-accent text-primary flex items-center justify-center font-semibold">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Procedures</p>
              <h3 className="text-2xl font-bold text-ink">{totalProcedures}</h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service by name or code..."
            className="pl-9 bg-background border-border"
          />
        </div>
        <div className="w-48">
          <Select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            options={CATEGORIES}
          />
        </div>
      </div>

      {/* Services Table */}
      <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Service Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Standard Fee</th>
                <th className="py-3 px-4">GST Rate</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-ink-muted">
                    Loading services master...
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-ink-muted">
                    <Activity className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                    <p className="font-medium text-ink">No services defined</p>
                    <p className="text-xs mt-1">Add standard consultation and procedure packages to speed up billing.</p>
                  </td>
                </tr>
              ) : (
                services.map((svc) => (
                  <tr key={svc._id} className="hover:bg-ice-50/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-primary text-xs">
                      {svc.code}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-ink">
                      {svc.name}
                    </td>
                    <td className="py-3.5 px-4 capitalize text-ink">
                      <span className="px-2 py-0.5 rounded-full text-xs bg-ice-100 text-primary border border-primary/10">
                        {svc.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-ink">
                      ₹{Math.round((svc.basePricePaise || 0) / 100).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-muted">
                      {svc.taxRateBps ? `${svc.taxRateBps / 100}% GST` : '0% (Exempt)'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-muted">
                      Standard
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={svc.isActive !== false ? 'success' : 'outline'}
                        className={canWrite?'cursor-pointer select-none':''}
                        role={canWrite?'button':undefined} tabIndex={canWrite?0:undefined} aria-disabled={!canWrite||toggleStatusMutation.isPending}
                        onKeyDown={e=>{if(canWrite&&!toggleStatusMutation.isPending&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleStatusMutation.mutate(svc);}}}
                        onClick={() => {if(canWrite&&!toggleStatusMutation.isPending)toggleStatusMutation.mutate(svc);}}
                      >
                        {svc.isActive !== false ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!canWrite} onClick={() => openEditModal(svc)}
                        className="text-primary hover:text-primary-hover hover:bg-accent"
                      >
                        <Edit2 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Service Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingService ? 'Edit Service' : 'Add Clinical Service'}</DialogTitle>
            <DialogDescription>
              {editingService
                ? 'Update service pricing, taxation, and duration settings.'
                : 'Define service package to enable single-click invoice generation.'}
            </DialogDescription>
          </DialogHeader>

          {errorMessage && (
            <div className="p-3 bg-danger/10 border border-danger/20 text-danger rounded-lg text-sm">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Service Code *</label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. OPD-GEN"
                disabled={!!editingService}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Category *</label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                options={CATEGORIES.filter((c) => c.value !== 'all')}
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-ink">Service Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. General Physician Consultation"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Standard Fee (₹) *</label>
              <Input
                type="number"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">GST Rate (%)</label>
              <Input
                type="number"
                min="0"
                max="100"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="0"
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-ink">Estimated Duration (Minutes)</label>
              <Input
                type="number"
                min="5"
                max="480"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)}
                placeholder="15"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!code || !name || price === '' || saveMutation.isPending}
              className="bg-primary hover:bg-primary-hover text-white"
            >
              {saveMutation.isPending ? 'Saving...' : editingService ? 'Update Service' : 'Save Service'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
