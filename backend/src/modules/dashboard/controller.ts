import type { Request, Response } from 'express';
import {BadRequestError} from '../../shared/errors.js';
import {indiaDate} from '../patients/visits.js';
import {PERMISSIONS} from '@clinic-os/permissions';
import { sendSuccess } from '../../shared/response.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { dashboardService } from './service.js';

export const getDashboardOverviewController = asyncHandler(async (req: Request, res: Response) => {
  const date=typeof req.query.date==='string'?req.query.date:indiaDate();
  const parsed=new Date(date+'T00:00:00Z');
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date>indiaDate())throw new BadRequestError('Choose a valid past or current date');
  const summary = await dashboardService.getOverview(req.tenantId!, req.branchId!,date);
  const granted=(req.user??req.actor)?.permissions??[];
  const canBilling=granted.includes(PERMISSIONS.BILLING_READ),canPatients=granted.includes(PERMISSIONS.PATIENTS_READ),canExpenses=granted.includes(PERMISSIONS.EXPENSES_READ);
  sendSuccess(res,{...summary,...(!canBilling?{invoicesToday:null,revenueToday:null,collectionsToday:null,outstandingDues:null,recentBills:[]}:{}),...(!canPatients?{registeredPatients:null,newPatientsToday:null,visitsToday:null,firstVisitsToday:null,repeatVisitsToday:null}:{}),...(!canExpenses?{expensesToday:null}:{})});
});
