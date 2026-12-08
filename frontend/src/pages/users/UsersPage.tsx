import * as React from 'react';
import {useAuth} from '@/hooks/useAuth';
import {PERMISSIONS} from '@clinic-os/permissions';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  UserCog,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Shield,
  Phone,
  Mail,
  Edit2,
  Lock,
  Users
} from 'lucide-react';
import { api } from '@/api';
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

const ROLE_OPTIONS = [
  { value: 'all', label: 'All Roles' },
  { value: 'receptionist', label: 'Receptionist / Billing Staff' },
  { value: 'pharmacist', label: 'Pharmacist' },
  { value: 'accountant', label: 'Accountant' }
];

export default function UsersPage() {
  const {can}=useAuth();const canWrite=can([PERMISSIONS.USERS_WRITE,PERMISSIONS.ROLES_MANAGE]);
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState('all');
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<any | null>(null);

  // Form State
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [role, setRole] = React.useState('receptionist');
  const [password, setPassword] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState('');

  const { data: usersData, isLoading,isError,error,refetch } = useQuery({
    queryKey: ['users-list', search, roleFilter],
    queryFn: () =>
      api.listUsers({
        search: search.trim() || undefined,
        role: roleFilter === 'all' ? undefined : roleFilter,
        limit: 100
      })
  });

  const users = (usersData?.data || []).filter(
    (u) => u.role !== 'clinic_owner' && u.role !== 'super_admin'
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      setErrorMessage('');
      if (editingUser) {
        return api.updateUser(editingUser._id, {
          name: name.trim(),
          mobile: mobile.trim(),
          role
        });
      } else {
        return api.createUser({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          role,
          password: password.trim()
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-list'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to save staff account');
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (usr: any) => {
      if (usr.isActive) {
        return api.deactivateUser(usr._id);
      } else {
        return api.activateUser(usr._id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-list'] });
    }
  });

  const resetForm = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setMobile('');
    setRole('receptionist');
    setPassword('');
    setErrorMessage('');
  };

  const openAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (usr: any) => {
    setEditingUser(usr);
    setName(usr.name);
    setEmail(usr.email);
    setMobile(usr.mobile || '');
    setRole(usr.role);
    setPassword('');
    setErrorMessage('');
    setIsModalOpen(true);
  };

  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.isActive !== false).length;
  const totalReceptionists = users.filter((u) => u.role === 'receptionist').length;
  const totalPharmacyAndAccounts = users.filter(
    (u) => u.role === 'pharmacist' || u.role === 'accountant'
  ).length;

  const formatRoleLabel = (r: string) => {
    const found = ROLE_OPTIONS.find((opt) => opt.value === r);
    return found ? found.label : r.replace('_', ' ');
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Users & Permissions"
        description="Manage clinic staff credentials, login access, and role-based permissions"
        actions={canWrite?
          <Button
            onClick={openAddModal}
            className="bg-primary hover:bg-primary-hover text-white shadow-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Staff Member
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
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Total Staff</p>
              <h3 className="text-2xl font-bold text-ink">{totalUsers}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-success/10 text-success flex items-center justify-center font-semibold">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Active Accounts</p>
              <h3 className="text-2xl font-bold text-success">{activeUsers}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center font-semibold">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Reception / Billing</p>
              <h3 className="text-2xl font-bold text-ink">{totalReceptionists}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-accent text-primary flex items-center justify-center font-semibold">
              <UserCog className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Pharmacy & Accounts</p>
              <h3 className="text-2xl font-bold text-ink">{totalPharmacyAndAccounts}</h3>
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
            placeholder="Search by name, email or mobile..."
            className="pl-9 bg-background border-border"
          />
        </div>
        <div className="w-56">
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={ROLE_OPTIONS}
          />
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-muted">
                    Loading staff members...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-ink-muted">
                    <UserCog className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                    <p className="font-medium text-ink">No staff accounts found</p>
                    <p className="text-xs mt-1">Create user credentials for receptionists, accountants, or physicians.</p>
                  </td>
                </tr>
              ) : (
                users.map((usr) => (
                  <tr key={usr._id} className="hover:bg-ice-50/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-ink">{usr.name}</div>
                      <div className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 text-ink-muted" />
                        {usr.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink font-medium">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-ink-muted" />
                        {usr.mobile || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-accent text-primary border border-primary/10">
                        {formatRoleLabel(usr.role)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={usr.isActive !== false ? 'success' : 'outline'}
                        className={canWrite?'cursor-pointer select-none':''}
                        role={canWrite?'button':undefined} tabIndex={canWrite?0:undefined} aria-disabled={!canWrite||toggleStatusMutation.isPending}
                        onKeyDown={e=>{if(canWrite&&!toggleStatusMutation.isPending&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleStatusMutation.mutate(usr);}}}
                        onClick={() => {if(canWrite&&!toggleStatusMutation.isPending)toggleStatusMutation.mutate(usr);}}
                      >
                        {usr.isActive !== false ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-muted">
                      {usr.createdAt ? new Date(usr.createdAt).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!canWrite} onClick={() => openEditModal(usr)}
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

      {/* Add / Edit Staff Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingUser ? 'Edit Staff Account' : 'Add New Staff Member'}</DialogTitle>
            <DialogDescription>
              {editingUser
                ? 'Update staff contact details and role assignment.'
                : 'Create secure login credentials and role assignment for staff.'}
            </DialogDescription>
          </DialogHeader>

          {errorMessage && (
            <div className="p-3 bg-danger/10 border border-danger/20 text-danger rounded-lg text-sm">
              {errorMessage}
            </div>
          )}

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Staff Full Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Sharma"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Email Address *</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@clinic.com"
                  disabled={!!editingUser}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Mobile Number *</label>
                <Input
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="9876543210"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Role Assignment *</label>
              <Select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                options={ROLE_OPTIONS.filter((r) => r.value !== 'all')}
              />
            </div>

            {!editingUser && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Temporary Password *</label>
                <div className="relative">
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                  />
                </div>
                <p className="text-[11px] text-ink-muted">User can reset password on their first login.</p>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!name || !mobile || (!editingUser && (!email || password.length < 8)) || saveMutation.isPending}
              className="bg-primary hover:bg-primary-hover text-white"
            >
              {saveMutation.isPending ? 'Saving...' : editingUser ? 'Update Staff' : 'Create Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
