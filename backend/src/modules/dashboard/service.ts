import dayjs from 'dayjs';
import { InvoiceModel } from '../billing/model.js';
import { DoctorModel } from '../doctors/model.js';
import { PatientModel } from '../patients/model.js';
import { PaymentModel } from '../payments/model.js';

export class DashboardService {
  async getOverview(clinicId: string, branchId: string) {
    const startOfDay = dayjs().startOf('day').toDate();
    const endOfDay = dayjs().endOf('day').toDate();

    const baseFilter = {
      $or: [{ clinicId }, { tenantId: clinicId }],
      archivedAt: null
    };

    const [
      registeredPatients,
      newPatientsToday,
      collectionsToday,
      outstandingDues,
      invoicesToday,
      revenueToday,
      availableDoctors
    ] = await Promise.all([
      PatientModel.countDocuments(baseFilter),
      PatientModel.countDocuments({
        ...baseFilter,
        createdAt: { $gte: startOfDay, $lte: endOfDay }
      }),
      PaymentModel.aggregate<{ total: number }>([
        {
          $match: {
            $or: [{ clinicId }, { tenantId: clinicId }],
            archivedAt: null,
            status: 'captured',
            paidAt: { $gte: startOfDay, $lte: endOfDay }
          }
        },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]).catch(() => [{ total: 0 }]),
      InvoiceModel.aggregate<{ total: number }>([
        {
          $match: {
            $or: [{ clinicId }, { tenantId: clinicId }],
            archivedAt: null,
            status: { $in: ['issued', 'partially_paid'] }
          }
        },
        { $group: { _id: null, total: { $sum: '$balanceDue' } } }
      ]).catch(() => [{ total: 0 }]),
      InvoiceModel.countDocuments({
        ...baseFilter,
        createdAt: { $gte: startOfDay, $lte: endOfDay }
      }),
      PaymentModel.aggregate<{ total: number }>([
        {
          $match: {
            $or: [{ clinicId }, { tenantId: clinicId }],
            archivedAt: null,
            status: 'captured',
            paidAt: { $gte: startOfDay, $lte: endOfDay }
          }
        },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]).catch(() => [{ total: 0 }]),
      DoctorModel.find({
        ...baseFilter,
        status: 'active'
      })
        .select('name doctorCode specializations consultationFeePaise isAcceptingPatients')
        .lean()
    ]);

    return {
      registeredPatients,
      newPatientsToday,
      collectionsToday: collectionsToday[0]?.total ?? 0,
      outstandingDues: outstandingDues[0]?.total ?? 0,
      invoicesToday,
      revenueToday: revenueToday[0]?.total ?? 0,
      availableDoctors
    };
  }
}

export const dashboardService = new DashboardService();
