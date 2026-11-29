import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { accountsRoutes } from './accounts/routes.js';
import { auditLogsRoutes } from './audit-logs/routes.js';
import { authRoutes } from './auth/routes.js';
import { billingRoutes } from './billing/routes.js';
import { branchesRoutes } from './branches/routes.js';
import { dashboardRoutes } from './dashboard/routes.js';
import { doctorsRoutes } from './doctors/routes.js';
import { expensesRoutes } from './expenses/routes.js';
import { inventoryRoutes } from './inventory/routes.js';
import { paymentsRoutes } from './payments/routes.js';
import { pharmacyRoutes } from './pharmacy/routes.js';
import { patientsRoutes } from './patients/routes.js';
import { reportsRoutes } from './reports/routes.js';
import { servicesRoutes } from './services/routes.js';
import { settingsRoutes } from './settings/routes.js';
import { usersRoutes } from './users/routes.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use(authenticate);
apiRouter.use('/branches', branchesRoutes);
apiRouter.use('/users', usersRoutes);
apiRouter.use('/patients', patientsRoutes);
apiRouter.use('/services', servicesRoutes);
apiRouter.use('/billing', billingRoutes);
apiRouter.use('/accounts', accountsRoutes);
apiRouter.use('/payments', paymentsRoutes);
apiRouter.use('/pharmacy', pharmacyRoutes);
apiRouter.use('/inventory', inventoryRoutes);
apiRouter.use('/doctors', doctorsRoutes);
apiRouter.use('/expenses', expensesRoutes);
apiRouter.use('/reports', reportsRoutes);
apiRouter.use('/settings', settingsRoutes);
apiRouter.use('/audit-logs', auditLogsRoutes);
apiRouter.use('/dashboard', dashboardRoutes);

const notificationsRouter = Router();
notificationsRouter.get('/', (_req, res) => {
  res.json({ success: true, data: [] });
});
notificationsRouter.patch('/:id/read', (_req, res) => {
  res.json({ success: true, data: { read: true } });
});
apiRouter.use('/notifications', notificationsRouter);
