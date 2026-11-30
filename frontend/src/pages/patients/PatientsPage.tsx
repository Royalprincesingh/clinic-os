import * as React from 'react';
import {useAuth} from '@/hooks/useAuth';
import {PERMISSIONS} from '@clinic-os/permissions';
import { Eye, Filter, Phone, Search, UserPlus, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { IPatient } from '@clinic-os/shared-types';
import { BLOOD_GROUPS, GENDERS } from '@clinic-os/shared-types';
import { apiGetPaginated } from '@/lib/api';
import { calculateAgeLabel, formatDate, formatPhone } from '@/lib/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { EmptyState } from '@/components/layout/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DataTable, type DataTableColumn } from '@/components/ui/table';

export default function PatientsPage() {
  const {can}=useAuth();const canWrite=can(PERMISSIONS.PATIENTS_WRITE);
  const navigate = useNavigate();
  const { page, limit, sortBy, sortOrder, search, setPage, setLimit, setSearch, toggleSort } =
    usePagination({ initialLimit: 20 });

  const [genderFilter, setGenderFilter] = React.useState('');
  const [bloodGroupFilter, setBloodGroupFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');

  const debouncedSearch = useDebounce(search, 350);

  const { data, isLoading, isFetching, refetch,isError,error } = useQuery({
    queryKey: [
      'patients-list',
      page,
      limit,
      sortBy,
      sortOrder,
      debouncedSearch,
      genderFilter,
      bloodGroupFilter,
      statusFilter
    ],
    queryFn: () =>
      apiGetPaginated<IPatient>('/patients', {
        params: {
          page,
          limit,
          sortBy,
          sortOrder,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(genderFilter ? { gender: genderFilter } : {}),
          ...(bloodGroupFilter ? { bloodGroup: bloodGroupFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {})
        }
      })
  });

  const patients = data?.items ?? [];
  const meta = data?.meta;

  const columns: DataTableColumn<IPatient>[] = [
    {
      key: 'uhid',
      header: 'UHID',
      sortable: true,
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {p.uhid || (p as any).patientCode || '—'}
        </span>
      )
    },
    {
      key: 'name',
      header: 'Patient Name',
      sortable: true,
      render: (p) => (
        <div className="flex items-center gap-2.5 min-w-[180px]">
          <Avatar name={p.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-oxford-900">{p.name}</p>
            <p className="truncate text-[11px] text-ink-muted">
              {p.gender} · {calculateAgeLabel(p.dateOfBirth, p.age, p.ageUnit)}
            </p>
          </div>
        </div>
      )
    },
    {
      key: 'mobile',
      header: 'Contact',
      render: (p) => (
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-oxford-800">
            <Phone className="h-3 w-3 text-ink-subtle" />
            {formatPhone(p.mobile)}
          </p>
          {p.email ? <p className="text-[11px] text-ink-muted">{p.email}</p> : null}
        </div>
      )
    },
    {
      key: 'bloodGroup',
      header: 'Blood Group',
      render: (p) =>
        p.bloodGroup ? <Badge variant="outline">{p.bloodGroup}</Badge> : <span className="text-ink-subtle">—</span>
    },
    {
      key: 'totalVisits',
      header: 'Visits',
      render: (p) => (
        <div className="text-xs">
          <span className="font-semibold text-oxford-900">{p.totalVisits ?? 0}</span>
          {p.lastVisitAt ? (
            <p className="text-[11px] text-ink-muted">Last: {formatDate(p.lastVisitAt)}</p>
          ) : null}
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <Badge variant={p.status === 'active' ? 'success' : 'muted'} dot>
          {p.status}
        </Badge>
      )
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (p) => (
        <Button
          variant="ghost"
          size="xs"
          leftIcon={<Eye className="h-3.5 w-3.5" />}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/clinic/patients/${p._id}`);
          }}
        >
          View
        </Button>
      )
    }
  ];

  const hasFilters = Boolean(search || genderFilter || bloodGroupFilter || statusFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Patients Directory"
        description="Search registered patients by UHID, name, or mobile number and open longitudinal clinical records."
        badge={
          meta ? <Badge variant="secondary">{meta.total} registered</Badge> : undefined
        }
        actions={canWrite?
          <Button
            leftIcon={<UserPlus className="h-4 w-4" />}
            onClick={() => navigate('/clinic/patients/form')}
          >
            Register Patient
          </Button>:undefined
        }
      />
      {isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error.message} <button className="underline" onClick={()=>void refetch()}>Retry</button></p>}

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <Input
                placeholder="Search by patient name, UHID, or mobile number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter by gender"
                value={genderFilter}
                onChange={(e) => {
                  setGenderFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { label: 'All Genders', value: '' },
                  ...GENDERS.map((g) => ({ label: g, value: g }))
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter by blood group"
                value={bloodGroupFilter}
                onChange={(e) => {
                  setBloodGroupFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { label: 'Blood Group', value: '' },
                  ...BLOOD_GROUPS.map((bg) => ({ label: bg, value: bg }))
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { label: 'All Statuses', value: '' },
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive', value: 'inactive' }
                ]}
              />
            </div>

            <div className="md:col-span-1 flex items-center justify-end">
              {hasFilters ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setGenderFilter('');
                    setBloodGroupFilter('');
                    setStatusFilter('');
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              ) : (
                <Button variant="outline" size="icon" onClick={() => refetch()} title="Apply filters">
                  <Filter className={`h-4 w-4 ${isFetching ? 'animate-pulse text-primary' : ''}`} />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={patients}
        rowKey={(row) => row._id}
        loading={isLoading}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={toggleSort}
        onRowClick={(patient) => navigate(`/clinic/patients/${patient._id}`)}
        emptyState={
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title={hasFilters ? 'No matching patients found' : 'No patients registered yet'}
            description={
              hasFilters
                ? 'Try clearing your search query or adjusting gender and blood group filters.'
                : 'Register your first patient to generate a clinic UHID and start booking appointments or OPD tokens.'
            }
            action={canWrite?
              <Button
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => navigate('/clinic/patients/form')}
              >
                Register Patient
              </Button>:undefined
            }
          />
        }
        pagination={
          meta
            ? {
                page: meta.page,
                totalPages: meta.totalPages,
                total: meta.total,
                limit: meta.limit,
                onPageChange: setPage,
                onLimitChange: setLimit
              }
            : undefined
        }
      />
    </div>
  );
}
