import {clinicSupportRoutes} from './platform/business.js';
import {requireModule} from './platform/entitlements.js';
import {platformRoutes} from './platform/routes.js';
import {whatsappRoutes} from './whatsapp/routes.js';
import {notificationsRoutes} from './notifications/routes.js';
import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { operationalAccountsRoutes } from './accounts/operationalRoutes.js';
import { auditLogsRoutes } from './audit-logs/routes.js';
import { authRoutes } from './auth/routes.js';
import { billingRoutes } from './billing/routes.js';
import { branchesRoutes } from './branches/routes.js';
import { dashboardRoutes } from './dashboard/routes.js';
import { doctorsRoutes } from './doctors/routes.js';
import { expensesRoutes } from './expenses/routes.js';
import { paymentsRoutes } from './payments/routes.js';
import { pharmacyRoutes } from './pharmacy/routes.js';
import { patientsRoutes } from './patients/routes.js';
import { reportsRoutes } from './reports/routes.js';
import { servicesRoutes } from './services/routes.js';
import { settingsRoutes } from './settings/routes.js';
import { usersRoutes } from './users/routes.js';

export const apiRouter = Router();

apiRouter.use('/platform', platformRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use(authenticate);
apiRouter.use('/workspace-support',clinicSupportRoutes);
apiRouter.use('/branches', branchesRoutes);
apiRouter.use('/users', usersRoutes);
apiRouter.use('/patients', patientsRoutes);
apiRouter.use('/services', servicesRoutes);
apiRouter.use('/billing', billingRoutes);
apiRouter.use('/payments', paymentsRoutes);
apiRouter.use('/pharmacy', pharmacyRoutes);
apiRouter.use('/doctors', doctorsRoutes);
apiRouter.use('/expenses',requireModule('expenses'), expensesRoutes);
apiRouter.use('/reports',requireModule('reports'), reportsRoutes);
apiRouter.use('/accounts',requireModule('accounts'),operationalAccountsRoutes);
apiRouter.use('/settings', settingsRoutes);
apiRouter.use('/audit-logs', auditLogsRoutes);
apiRouter.use('/dashboard', dashboardRoutes);

apiRouter.use('/notifications',notificationsRoutes);

apiRouter.use('/whatsapp',whatsappRoutes);
