import type { Request, Response } from 'express';
import {PERMISSIONS} from '@clinic-os/permissions';
import { sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { dashboardService } from './service.js';

export const getDashboardOverviewController = asyncHandler(async (req: Request, res: Response) => {
  const summary = await dashboardService.getOverview(req.tenantId!, req.branchId!);
  const granted=(req.user??req.actor)?.permissions??[];
  const canBilling=granted.includes(PERMISSIONS.BILLING_READ),canPatients=granted.includes(PERMISSIONS.PATIENTS_READ),canExpenses=granted.includes(PERMISSIONS.EXPENSES_READ);
  sendSuccess(res,{...summary,...(!canBilling?{invoicesToday:null,revenueToday:null,collectionsToday:null,outstandingDues:null,recentBills:[]}:{}),...(!canPatients?{registeredPatients:null,newPatientsToday:null}:{}),...(!canExpenses?{expensesToday:null}:{})});
});
