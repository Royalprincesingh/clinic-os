import dayjs from 'dayjs';
import { NotFoundError } from '../../shared/errors.js';
import { buildPaginationMeta, type PaginationParams } from '../../shared/pagination.js';
import { getNextSequence } from '../../utils/numbering.js';
import { DoctorModel } from './model.js';
import type { CreateDoctorDto, DoctorSlotsResponse, TimeSlot, UpdateDoctorDto } from './types.js';

export class DoctorsService {
  async list(clinicId: string, branchId: string, pagination: PaginationParams) {
    const filter: Record<string, unknown> = {
      $or: [{ clinicId }, { tenantId: clinicId }],
      status: { $in: ['active','inactive','on_leave','suspended'] }
    };

    if (pagination.search) {
      const regex = { $regex: pagination.search, $options: 'i' };
      filter.$and = [
        {
          $or: [
            { name: regex },
            { specializations: regex },
            { doctorCode: regex },
            { mobile: regex }
          ]
        }
      ];
    }

    const [items, total] = await Promise.all([
      DoctorModel.find(filter)
        .sort({ name: 1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      DoctorModel.countDocuments(filter)
    ]);

    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async getById(clinicId: string, id: string) {
    const doctor = await DoctorModel.findOne({
      _id: id,
      $or: [{ clinicId }, { tenantId: clinicId }]
    }).lean();

    if (!doctor) throw new NotFoundError('Doctor');
    return doctor;
  }

  async create(clinicId: string, branchId: string, input: CreateDoctorDto, actorId?: string) {
    const { code: doctorCode } = await getNextSequence(clinicId, branchId, 'doctor', 'DOC', 3);

    const specializations = input.specializations || (input.specialization ? [input.specialization] : ['General Medicine']);
    const qualifications = input.qualifications || (input.qualification ? [input.qualification] : ['MBBS']);
    const feePaise = input.consultationFeePaise ?? (input.consultationFee !== undefined ? Math.round(input.consultationFee * 100) : 50000);
    const followUpFeePaise = input.followUpFeePaise ?? (input.followUpFee ? Math.round(input.followUpFee * 100) : 30000);

    const doc = await DoctorModel.create({
      clinicId,
      tenantId: clinicId,
      branchIds: [branchId],
      primaryBranchId: branchId,
      doctorCode: input.doctorCode || doctorCode,
      name: input.name,
      gender: input.gender || 'male',
      mobile: input.mobile,
      email: input.email,
      specializations,
      qualifications,
      registrationNumber: input.registrationNumber,
      registrationCouncil: input.registrationCouncil || 'State Medical Council',
      yearsOfExperience: input.yearsOfExperience || 5,
      defaultConsultationDurationMinutes: input.defaultConsultationDurationMinutes || input.slotDurationMinutes || 15,
      consultationFeePaise: feePaise,
      followUpFeePaise: followUpFeePaise,
      followUpFreeDays: 7,
      isAcceptingPatients: input.isAcceptingPatients !== undefined ? input.isAcceptingPatients : true,
      status: input.status || 'active',
      createdBy: actorId
    });

    return doc.toObject();
  }

  async update(clinicId: string, branchId: string, id: string, input: UpdateDoctorDto, actorId?: string) {
    const updatePayload: Record<string, unknown> = {
      ...input,
      updatedBy: actorId
    };

    if(input.isAvailable!==undefined){updatePayload.status=input.isAvailable?'active':'inactive';updatePayload.isAcceptingPatients=input.isAvailable;delete updatePayload.isAvailable;}
    if(input.qualification!==undefined){updatePayload.qualifications=input.qualification?[input.qualification]:[];delete updatePayload.qualification;}
    if(input.slotDurationMinutes!==undefined){updatePayload.defaultConsultationDurationMinutes=input.slotDurationMinutes;delete updatePayload.slotDurationMinutes;}
    if (input.consultationFee !== undefined && input.consultationFeePaise === undefined) {
      updatePayload.consultationFeePaise = Math.round(input.consultationFee * 100);
    }
    if (input.followUpFee !== undefined && input.followUpFeePaise === undefined) {
      updatePayload.followUpFeePaise = Math.round(input.followUpFee * 100);
    }
    if (input.specialization && !input.specializations) {
      updatePayload.specializations = [input.specialization];
    }

    const updated = await DoctorModel.findOneAndUpdate(
      {
        _id: id,
        $or: [{ clinicId }, { tenantId: clinicId }]
      },
      { $set: updatePayload },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) throw new NotFoundError('Doctor');
    return updated;
  }

  async getAvailableSlots(clinicId: string, branchId: string, doctorId: string, date: string): Promise<DoctorSlotsResponse> {
    const doctor = await this.getById(clinicId, doctorId);

    const duration = doctor.defaultConsultationDurationMinutes || 15;
    const startHour = 9;
    const endHour = 17;
    const breakStart = '13:00';
    const breakEnd = '14:00';
    const targetDate = dayjs(date);

    // Appointment/consultation booking removed in billing scope: no booked slots
    const bookedAppointments: Array<{ slotStart?: string; scheduledAt?: Date }> = [];

    const bookedTimes = new Set(
      bookedAppointments.map((a) => {
        if (a.slotStart) return a.slotStart;
        return dayjs(a.scheduledAt).format('HH:mm');
      })
    );

    const slots: TimeSlot[] = [];
    let current = targetDate.hour(startHour).minute(0).second(0);
    const end = targetDate.hour(endHour).minute(0).second(0);

    while (current.isBefore(end)) {
      const timeStr = current.format('HH:mm');
      const nextTime = current.add(duration, 'minute');
      const endTimeStr = nextTime.format('HH:mm');

      let isAvailable = true;
      let reason: string | undefined;

      // Check break time
      if (timeStr >= breakStart && timeStr < breakEnd) {
        isAvailable = false;
        reason = 'Break';
      } else if (bookedTimes.has(timeStr)) {
        isAvailable = false;
        reason = 'Booked';
      }

      slots.push({
        time: timeStr,
        endTime: endTimeStr,
        isAvailable,
        reason
      });

      current = nextTime;
    }

    return {
      doctorId,
      date,
      slotDurationMinutes: duration,
      slots
    };
  }
}

export const doctorsService = new DoctorsService();
