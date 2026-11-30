import dayjs from 'dayjs';
import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { getNextSequence } from '../../utils/numbering.js';
import { PatientModel } from './model.js';
import type { CheckDuplicatesDto, CreatePatientDto, PatientFilterQuery, UpdatePatientDto } from './types.js';

export class PatientsService {
  async list(clinicId: string, branchId: string, pagination: PaginationParams, filters?: PatientFilterQuery) {
    const filter: Record<string, unknown> = {
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    };

    if (filters?.branchId) {
      filter.branchId = filters.branchId;
    }

    if (filters?.gender) {
      filter.gender = filters.gender;
    }

    if (filters?.bloodGroup) {
      filter.bloodGroup = filters.bloodGroup;
    }

    if (filters?.status) {
      filter.status = filters.status;
    }

    if (filters?.startDate || filters?.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (filters.startDate) dateFilter.$gte = dayjs(filters.startDate).startOf('day').toDate();
      if (filters.endDate) dateFilter.$lte = dayjs(filters.endDate).endOf('day').toDate();
      filter.createdAt = dateFilter;
    }

    if (pagination.search) {
      const escaped=pagination.search.slice(0,120).replace(/[.*+?^${}()|[\]\\]/g, ch => '\\'+ch);
      const searchRegex = { $regex: escaped, $options: 'i' };
      filter.$and = [
        {
          $or: [
            { name: searchRegex },
            { mobile: { $regex: escaped } },
            { uhid: searchRegex }
          ]
        }
      ];
    }

    const [items, total] = await Promise.all([
      PatientModel.find(filter)
        .sort({ [pagination.sortBy]: pagination.sortOrder === 'asc' ? 1 : -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      PatientModel.countDocuments(filter)
    ]);

    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(clinicId: string, branchId: string, input: CreatePatientDto, actorId?: string) {
    // Atomic sequential UHID generation (e.g. PT-000001)
    const { code: uhid } = await getNextSequence(clinicId, branchId, 'patient_uhid', 'PT', 6);

    const doc = await PatientModel.create({
      ...input,
      clinicId,
      tenantId: clinicId,
      branchId,
      registeredBranch: branchId,
      uhid,
      createdBy: actorId,
      totalVisits: 0
    });

    return doc.toObject();
  }

  async getById(clinicId: string, branchId: string, id: string) {
    const patient = await PatientModel.findOne({
      _id: id,
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    }).lean();

    if (!patient) throw new NotFoundError('Patient');
    return patient;
  }

  async update(clinicId: string, branchId: string, id: string, input: UpdatePatientDto, actorId?: string) {
    const updated = await PatientModel.findOneAndUpdate(
      {
        _id: id,
        $or: [{ clinicId }, { tenantId: clinicId }],
        archivedAt: null
      },
      { $set: { ...input, updatedBy: actorId } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) throw new NotFoundError('Patient');
    return updated;
  }

  async checkDuplicates(clinicId: string, input: CheckDuplicatesDto) {
    const conditions: Record<string, unknown>[] = [
      { mobile: input.mobile }
    ];

    if (input.name) {
      const name=input.name.trim().slice(0,140).replace(/[.*+?^${}()|[\]\\]/g,ch=>'\\'+ch);
      conditions.push({ name: { $regex: `^${name}import dayjs from 'dayjs';
import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { getNextSequence } from '../../utils/numbering.js';
import { PatientModel } from './model.js';
import type { CheckDuplicatesDto, CreatePatientDto, PatientFilterQuery, UpdatePatientDto } from './types.js';

export class PatientsService {
  async list(clinicId: string, branchId: string, pagination: PaginationParams, filters?: PatientFilterQuery) {
    const filter: Record<string, unknown> = {
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    };

    if (filters?.branchId) {
      filter.branchId = filters.branchId;
    }

    if (filters?.gender) {
      filter.gender = filters.gender;
    }

    if (filters?.bloodGroup) {
      filter.bloodGroup = filters.bloodGroup;
    }

    if (filters?.status) {
      filter.status = filters.status;
    }

    if (filters?.startDate || filters?.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (filters.startDate) dateFilter.$gte = dayjs(filters.startDate).startOf('day').toDate();
      if (filters.endDate) dateFilter.$lte = dayjs(filters.endDate).endOf('day').toDate();
      filter.createdAt = dateFilter;
    }

    if (pagination.search) {
      const escaped=pagination.search.slice(0,120).replace(/[.*+?^${}()|[\]\\]/g, ch => '\\'+ch);
      const searchRegex = { $regex: escaped, $options: 'i' };
      filter.$and = [
        {
          $or: [
            { name: searchRegex },
            { mobile: { $regex: escaped } },
            { uhid: searchRegex }
          ]
        }
      ];
    }

    const [items, total] = await Promise.all([
      PatientModel.find(filter)
        .sort({ [pagination.sortBy]: pagination.sortOrder === 'asc' ? 1 : -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      PatientModel.countDocuments(filter)
    ]);

    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async create(clinicId: string, branchId: string, input: CreatePatientDto, actorId?: string) {
    // Atomic sequential UHID generation (e.g. PT-000001)
    const { code: uhid } = await getNextSequence(clinicId, branchId, 'patient_uhid', 'PT', 6);

    const doc = await PatientModel.create({
      ...input,
      clinicId,
      tenantId: clinicId,
      branchId,
      registeredBranch: branchId,
      uhid,
      createdBy: actorId,
      totalVisits: 0
    });

    return doc.toObject();
  }

  async getById(clinicId: string, branchId: string, id: string) {
    const patient = await PatientModel.findOne({
      _id: id,
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    }).lean();

    if (!patient) throw new NotFoundError('Patient');
    return patient;
  }

  async update(clinicId: string, branchId: string, id: string, input: UpdatePatientDto, actorId?: string) {
    const updated = await PatientModel.findOneAndUpdate(
      {
        _id: id,
        $or: [{ clinicId }, { tenantId: clinicId }],
        archivedAt: null
      },
      { $set: { ...input, updatedBy: actorId } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) throw new NotFoundError('Patient');
    return updated;
  }

  async checkDuplicates(clinicId: string, input: CheckDuplicatesDto) {
    const conditions: Record<string, unknown>[] = [
      { mobile: input.mobile }
    ];

    if (input.name) {
      , $options: 'i' } });
    }

    const matches = await PatientModel.find({
      archivedAt: null,
      $and: [
        { $or: [{ clinicId }, { tenantId: clinicId }] },
        { $or: conditions }
      ]
    })
      .select('uhid name mobile gender age dateOfBirth createdAt')
      .limit(5)
      .lean();

    return {
      hasPotentialDuplicates: matches.length > 0,
      matches
    };
  }

  async getStats(clinicId: string, branchId: string) {
    const startOfToday = dayjs().startOf('day').toDate();
    const endOfToday = dayjs().endOf('day').toDate();

    const baseFilter = {
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    };

    const [total, newToday, active, repeatToday] = await Promise.all([
      PatientModel.countDocuments(baseFilter),
      PatientModel.countDocuments({
        ...baseFilter,
        createdAt: { $gte: startOfToday, $lte: endOfToday }
      }),
      PatientModel.countDocuments({
        ...baseFilter,
        status: 'active'
      }),
      PatientModel.countDocuments({
        ...baseFilter,
        totalVisits: { $gt: 1 },
        lastVisitAt: { $gte: startOfToday, $lte: endOfToday }
      })
    ]);

    return {
      total,
      newToday,
      repeatToday,
      active
    };
  }

  async archive(clinicId: string, branchId: string, id: string, actorId?: string) {
    const updated = await PatientModel.findOneAndUpdate(
      {
        _id: id,
        $or: [{ clinicId }, { tenantId: clinicId }],
        archivedAt: null
      },
      {
        $set: {
          archivedAt: new Date(),
          status: 'archived',
          updatedBy: actorId
        }
      },
      { new: true }
    ).lean();

    if (!updated) throw new NotFoundError('Patient');
    return { success: true, message: 'Patient archived' };
  }

  async export(clinicId: string, branchId: string) {
    return PatientModel.find({
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    })
      .select('uhid name mobile alternateMobile gender age bloodGroup city state status createdAt')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
  }
}

export const patientsService = new PatientsService();
