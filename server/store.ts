import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from './models/User.js';
import { ChildProfile } from './models/ChildProfile.js';
import { HealthDocument } from './models/HealthDocument.js';
import { Appointment } from './models/Appointment.js';
import { CareGuide } from './models/CareGuide.js';
import { EquipmentListing } from './models/EquipmentListing.js';
import { ForumPost } from './models/ForumPost.js';

const DB_FILE_PATH = path.join(process.cwd(), 'clean_database.json');
const OLD_MOCK_DOCS_PATH = path.join(process.cwd(), 'mock_documents.json');
const MONGO_CLEANED_FLAG_PATH = path.join(process.cwd(), '.mongo_cleaned_v2.flag');
const CURRENT_DB_VERSION = 2;

export interface StoredUser {
  _id: string;
  id: string;
  name: string;
  email: string;
  password: string;
  role: 'Parent' | 'Medical Expert' | 'Admin';
  accountType: 'parent' | 'doctor' | 'admin';
  isDoctor: boolean;
  specialization?: string;
  phone?: string;
  workingHours?: { start: string; end: string };
  emailVerified: boolean;
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  users: StoredUser[];
  children: any[];
  documents: any[];
  guides: any[];
  appointments: any[];
  forumPosts: any[];
  equipment: any[];
}

export const FIXED_ACCOUNTS_SEED = [
  {
    _id: 'user-admin-1',
    id: 'user-admin-1',
    name: 'System Admin',
    email: 'admin@ability.com',
    plainPassword: '123456',
    role: 'Admin' as const,
    accountType: 'admin' as const,
    isDoctor: false,
    emailVerified: true,
  },
  {
    _id: 'user-doctor-1',
    id: 'user-doctor-1',
    name: 'Dr. Ahmed Mansour',
    email: 'doctor@ability.com',
    plainPassword: '123456',
    role: 'Medical Expert' as const,
    accountType: 'doctor' as const,
    isDoctor: true,
    specialization: 'Pediatric Neurologist',
    phone: '+1 (555) 234-5678',
    workingHours: { start: '09:00', end: '17:00' },
    emailVerified: true,
  },
  {
    _id: 'user-parent-1',
    id: 'user-parent-1',
    name: 'Omar Khaled',
    email: 'parent@ability.com',
    plainPassword: '123456',
    role: 'Parent' as const,
    accountType: 'parent' as const,
    isDoctor: false,
    emailVerified: true,
  },
];

function createInitialCleanDatabase(): DatabaseSchema {
  const passwordHash = bcrypt.hashSync('123456', 10);
  const now = new Date().toISOString();

  return {
    version: CURRENT_DB_VERSION,
    users: FIXED_ACCOUNTS_SEED.map(acc => ({
      _id: acc._id,
      id: acc.id,
      name: acc.name,
      email: acc.email,
      password: passwordHash,
      role: acc.role,
      accountType: acc.accountType,
      isDoctor: acc.isDoctor,
      specialization: acc.specialization,
      phone: acc.phone,
      workingHours: acc.workingHours,
      emailVerified: true,
      createdAt: now,
    })),
    children: [],
    documents: [],
    guides: [],
    appointments: [],
    forumPosts: [],
    equipment: [],
  };
}

class LocalStore {
  public data: DatabaseSchema;

  constructor() {
    try {
      if (fs.existsSync(OLD_MOCK_DOCS_PATH)) {
        fs.unlinkSync(OLD_MOCK_DOCS_PATH);
      }
    } catch (e) {
      // ignore
    }

    this.data = this.load();
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && parsed.version === CURRENT_DB_VERSION && Array.isArray(parsed.users)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read local database file, initializing fresh store:', err);
    }

    return createInitialCleanDatabase();
  }

  public save(dataToSave: DatabaseSchema = this.data) {
    if (process.env.MONGODB_URI) return;
    try {
      fs.writeFileSync(DB_FILE_PATH, JSON.stringify(dataToSave, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save local database file:', err);
    }
  }

  public resetToClean() {
    this.data = createInitialCleanDatabase();
    this.save();
    return this.data;
  }
}

export const dbStore = new LocalStore();

export async function cleanAndSeedMongoDatabase(forceWipe = false) {
  if (mongoose.connection.readyState !== 1) return;

  if (forceWipe) {
    console.log('🧹 Cleaning old MongoDB collections...');
    await Promise.all([
      User.deleteMany({}),
      ChildProfile.deleteMany({}),
      HealthDocument.deleteMany({}),
      Appointment.deleteMany({}),
      CareGuide.deleteMany({}),
      EquipmentListing.deleteMany({}),
      ForumPost.deleteMany({}),
    ]);
    console.log('✅ Old MongoDB data wiped clean.');
  }

  // Ensure the 3 fixed accounts exist in MongoDB
  for (const acc of FIXED_ACCOUNTS_SEED) {
    const existing = await User.findOne({ email: acc.email });
    if (!existing) {
      await User.create({
        name: acc.name,
        email: acc.email,
        password: acc.plainPassword,
        role: acc.role,
        accountType: acc.accountType,
        isDoctor: acc.isDoctor,
        specialization: acc.specialization,
        phone: acc.phone,
        workingHours: acc.workingHours,
        emailVerified: true,
        emailVerifiedAt: new Date(),
      });
      console.log(`👤 Seeded fixed account in MongoDB: ${acc.email} (${acc.role})`);
    }
  }
}
