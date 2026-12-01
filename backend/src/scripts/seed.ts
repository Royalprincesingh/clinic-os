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

  console.log('Seeding Doctors...');
  const doctorsData = [
    {
      doctorCode: 'DOC-001',
      name: 'Dr. Neha Sharma',
      gender: 'female',
      mobile: '+919876543210',
      email: 'neha.sharma@clinic.local',
      specializations: ['General Medicine', 'Internal Medicine'],
      qualifications: ['MBBS', 'MD (Medicine)'],
      registrationNumber: 'KMC-48291',
      consultationFeePaise: 50000,
      followUpFeePaise: 30000,
      defaultConsultationDurationMinutes: 15,
      isAcceptingPatients: true,
      status: 'active'
    },
    {
      doctorCode: 'DOC-002',
      name: 'Dr. Anand Rao',
      gender: 'male',
      mobile: '+919876543211',
      email: 'anand.rao@clinic.local',
      specializations: ['Orthopedics', 'Joint Specialist'],
      qualifications: ['MBBS', 'MS (Ortho)'],
      registrationNumber: 'KMC-39102',
      consultationFeePaise: 70000,
      followUpFeePaise: 40000,
      defaultConsultationDurationMinutes: 15,
      isAcceptingPatients: true,
      status: 'active'
    },
    {
      doctorCode: 'DOC-003',
      name: 'Dr. Priya Deshmukh',
      gender: 'female',
      mobile: '+919876543212',
      email: 'priya.deshmukh@clinic.local',
      specializations: ['Gynecology', 'Obstetrics'],
      qualifications: ['MBBS', 'DGO'],
      registrationNumber: 'KMC-51092',
      consultationFeePaise: 60000,
      followUpFeePaise: 35000,
      defaultConsultationDurationMinutes: 15,
      isAcceptingPatients: true,
      status: 'active'
    }
  ];

  const doctors = [];
  for (const doc of doctorsData) {
    const saved = await DoctorModel.findOneAndUpdate(
      { clinicId, registrationNumber: doc.registrationNumber },
      { ...doc, clinicId, tenantId: clinicId, branchIds: [branchId], primaryBranchId: branchId },
      { upsert: true, new: true }
    );
    doctors.push(saved);
  }

  console.log('Seeding Patients...');
  const patientsData = [
    {
      uhid: 'PT-000001',
      name: 'Aarav Mehta',
      gender: 'Male',
      age: 34,
      mobile: '+919876543210',
      bloodGroup: 'O+',
      city: 'Bengaluru',
      state: 'Karnataka',
      allergies: ['Penicillin'],
      medicalConditions: ['Hypertension'],
      totalVisits: 3,
      lastVisitAt: new Date(),
      status: 'active'
    },
    {
      uhid: 'PT-000002',
      name: 'Meera Iyer',
      gender: 'Female',
      age: 28,
      mobile: '+919876543211',
      bloodGroup: 'B+',
      city: 'Bengaluru',
      state: 'Karnataka',
      allergies: [],
      medicalConditions: [],
      totalVisits: 1,
      lastVisitAt: new Date(),
      status: 'active'
    },
    {
      uhid: 'PT-000003',
      name: 'Kabir Verma',
      gender: 'Male',
      age: 45,
      mobile: '+919876543212',
      bloodGroup: 'A+',
      city: 'Bengaluru',
      state: 'Karnataka',
      allergies: ['Sulfa drugs'],
      medicalConditions: ['Type 2 Diabetes'],
      totalVisits: 2,
      lastVisitAt: new Date(),
      status: 'active'
    },
    {
      uhid: 'PT-000004',
      name: 'Sunita Sharma',
      gender: 'Female',
      age: 62,
      mobile: '+919876543213',
      bloodGroup: 'AB+',
      city: 'Bengaluru',
      state: 'Karnataka',
      allergies: ['Dust', 'Pollen'],
      medicalConditions: ['Asthma'],
      totalVisits: 4,
      lastVisitAt: new Date(),
      status: 'active'
    }
  ];

  const patients = [];
  for (const pat of patientsData) {
    const saved = await PatientModel.findOneAndUpdate(
      { clinicId, uhid: pat.uhid },
      { ...pat, clinicId, tenantId: clinicId, branchId, registeredBranch: branchId },
      { upsert: true, new: true }
    );
    patients.push(saved);
  }

  console.log('✅ Seeding completed successfully!');
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
