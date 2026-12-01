import '../config/loadEnv.js';
import bcrypt from 'bcryptjs';
import dayjs from 'dayjs';
import { connectDatabase, disconnectDatabase } from '../shared/database.js';
import { Clinic } from '../modules/branches/model.js';
import { Branch } from '../modules/branches/model.js';
import { UserModel } from '../modules/users/model.js';
import { DoctorModel } from '../modules/doctors/model.js';
import { PatientModel } from '../modules/patients/model.js';
import { getNextSequence } from '../utils/numbering.js';

async function seed() {
  if(process.env.CLINIC_ISOLATED_E2E!=='1'||!/^mongodb:\/\/127\.0\.0\.1:27017\/clinic_os_e2e_test(?:\?|$)/.test(process.env.MONGODB_URI??''))throw Error('Refusing to seed non-isolated database');
  console.log('Connecting to database...');
  await connectDatabase();

  const clinicId = '67484d720000000000000001';
  const branchId = '67484d720000000000000002';
  const today = dayjs().format('YYYY-MM-DD');

  console.log('Seeding Clinic and Branch...');
  await Clinic.findOneAndUpdate(
    { $or: [{ _id: clinicId }, { slug: 'northstar-family-clinic' }] },
    {
      _id: clinicId,
      tenantId: clinicId,
      clinicCode: 'CLINIC-001',
      name: 'Northstar Family Clinic',
      legalEntityName: 'Northstar Healthcare Pvt Ltd',
      slug: 'northstar-family-clinic',
      primaryEmail: 'info@northstarclinic.local',
      primaryMobile: '+919876543200',
      status: 'active'
    },
    { upsert: true, new: true }
  );

  await Branch.findOneAndUpdate(
    { $or: [{ _id: branchId }, { branchCode: 'BLR-IND-01' }] },
    {
      _id: branchId,
      clinicId,
      tenantId: clinicId,
      branchId: 'BLR-IND-01',
      branchCode: 'BLR-IND-01',
      name: 'Indiranagar Branch',
      phone: '+919876543201',
      email: 'indiranagar@northstarclinic.local',
      address: '100ft Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'IN',
      postalCode: '560038',
      timezone: 'Asia/Kolkata',
      status: 'active',
      isActive: true
    },
    { upsert: true, new: true }
  );

  console.log('Seeding Admin User...');
  const passwordHash = await bcrypt.hash('Admin@1234', 10);
  await UserModel.findOneAndUpdate(
    { email: 'admin@clinic.local' },
    {
      tenantId: clinicId,
      clinicId,
      branchId,
      name: 'Dr. Rahul Sharma',
      email: 'admin@clinic.local',
      mobile: '+919876543200',
      role: 'clinic_owner',
      passwordHash,
      isActive: true
    },
    { upsert: true, new: true }
  );

  await disconnectDatabase();
}
seed().catch(e=>{console.error(e);process.exit(1);});
