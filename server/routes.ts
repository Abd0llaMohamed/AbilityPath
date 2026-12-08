import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { ChildProfile } from './models/ChildProfile.js';
import { HealthDocument } from './models/HealthDocument.js';
import { Appointment } from './models/Appointment.js';
import { CareGuide } from './models/CareGuide.js';
import { EquipmentListing } from './models/EquipmentListing.js';
import { ForumPost } from './models/ForumPost.js';
import { User } from './models/User.js';
import { protect, AuthRequest, isAdminUser, isDoctorUser, invalidateUserCache } from './middleware/auth.js';
import { authRoutes } from './routes/authRoutes.js';
import { sendVerificationEmailToUser } from './controllers/authController.js';
import { dbStore, cleanAndSeedMongoDatabase } from './store.js';

// Multer config (memory storage so files are saved directly into MongoDB as Data URLs)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    const isAllowed =
      allowedTypes.includes(file.mimetype) ||
      file.originalname.toLowerCase().match(/\.(pdf|jpg|jpeg|png|webp|doc|docx)$/);
    if (isAllowed) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

export const apiRoutes = express.Router();

// --- Auth Routes ---
apiRoutes.use('/auth', authRoutes);

// Protect all following routes with auth middleware
apiRoutes.use(protect);

// Update current user profile
apiRoutes.patch('/me', async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const idx = dbStore.data.users.findIndex(u => u._id === userId || u.id === userId);
    if (idx !== -1) {
      dbStore.data.users[idx] = { ...dbStore.data.users[idx], ...req.body };
      dbStore.save();
      const { password, ...safeUser } = dbStore.data.users[idx];
      return res.json(safeUser);
    }
    return res.status(404).json({ error: 'User not found' });
  }
  try {
    const updatedUser = await User.findByIdAndUpdate(userId, req.body, {
      new: true,
      runValidators: true
    });
    invalidateUserCache(userId);
    res.json(updatedUser);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// ADMIN MANAGEMENT ROUTES (Users, Roles/Access, Database Clean Reset)
// ============================================================================

apiRoutes.get('/admin/users', async (req: AuthRequest, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  if (!process.env.MONGODB_URI) {
    const safeUsers = dbStore.data.users.map(({ password, ...rest }) => rest);
    return res.json(safeUsers);
  }
  try {
    const users = await User.find({}).sort({ createdAt: -1 });
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/admin/users', async (req: AuthRequest, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  try {
    const { name, email, password, role, specialization, phone, workingHours } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!name || !normalizedEmail || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    const targetRole = role || 'Parent';
    const isDoctor = targetRole === 'Medical Expert';
    const accountType = targetRole === 'Admin' ? 'admin' : isDoctor ? 'doctor' : 'parent';

    if (!process.env.MONGODB_URI) {
      if (dbStore.data.users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        return res.status(400).json({ error: 'Email already exists' });
      }
      const id = `user-${Date.now()}`;
      const newUser = {
        _id: id,
        id,
        name,
        email: normalizedEmail,
        password: bcrypt.hashSync(password, 10),
        role: targetRole,
        accountType: accountType as any,
        isDoctor,
        specialization: specialization || (isDoctor ? 'Medical Specialist' : undefined),
        phone: phone || undefined,
        workingHours: workingHours || (isDoctor ? { start: '09:00', end: '17:00' } : undefined),
        emailVerified: true,
        createdAt: new Date().toISOString()
      };
      dbStore.data.users.push(newUser);
      dbStore.save();
      const { password: _, ...safeUser } = newUser;
      return res.status(201).json(safeUser);
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    const created = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: targetRole,
      accountType,
      isDoctor,
      specialization: specialization || (isDoctor ? 'Medical Specialist' : undefined),
      phone,
      workingHours: workingHours || (isDoctor ? { start: '09:00', end: '17:00' } : undefined),
      emailVerified: false
    });

    try {
      await sendVerificationEmailToUser(created, req);
    } catch (emailErr) {
      console.error('Failed to send verification email on admin user creation:', emailErr);
    }

    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.patch('/admin/users/:id', async (req: AuthRequest, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  try {
    const { name, email, role, specialization, phone, workingHours, password, emailVerified } = req.body;
    const updates: any = {};
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email.trim().toLowerCase();
    if (role !== undefined) {
      updates.role = role;
      updates.isDoctor = role === 'Medical Expert';
      updates.accountType = role === 'Admin' ? 'admin' : role === 'Medical Expert' ? 'doctor' : 'parent';
      if (role === 'Medical Expert') {
        updates.specialization = specialization || 'Medical Specialist';
        updates.workingHours = workingHours || { start: '09:00', end: '17:00' };
      }
    }
    if (specialization !== undefined) updates.specialization = specialization;
    if (phone !== undefined) updates.phone = phone;
    if (workingHours !== undefined) updates.workingHours = workingHours;
    if (emailVerified !== undefined) {
      updates.emailVerified = Boolean(emailVerified);
      if (emailVerified) updates.emailVerifiedAt = new Date();
    }

    if (!process.env.MONGODB_URI) {
      const idx = dbStore.data.users.findIndex(
        u => u._id === req.params.id || u.id === req.params.id
      );
      if (idx === -1) return res.status(404).json({ error: 'User not found' });
      if (password && password.trim().length >= 4) {
        updates.password = bcrypt.hashSync(password.trim(), 10);
      }
      dbStore.data.users[idx] = { ...dbStore.data.users[idx], ...updates };
      dbStore.save();
      const { password: _, ...safeUser } = dbStore.data.users[idx];
      return res.json(safeUser);
    }

    const userDoc: any = await User.findById(req.params.id);
    if (!userDoc) return res.status(404).json({ error: 'User not found' });

    Object.assign(userDoc, updates);
    if (password && password.trim().length >= 4) {
      userDoc.password = password.trim();
    }
    await userDoc.save();
    invalidateUserCache(req.params.id);
    res.json(userDoc);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/admin/users/:id', async (req: AuthRequest, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  try {
    if (!process.env.MONGODB_URI) {
      const idx = dbStore.data.users.findIndex(
        u => u._id === req.params.id || u.id === req.params.id
      );
      if (idx === -1) return res.status(404).json({ error: 'User not found' });
      dbStore.data.users.splice(idx, 1);
      dbStore.save();
      invalidateUserCache(req.params.id);
      return res.json({ message: 'User deleted successfully' });
    }
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'User not found' });
    invalidateUserCache(req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/admin/reset-db', async (req: AuthRequest, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  try {
    dbStore.resetToClean();
    if (process.env.MONGODB_URI) {
      await cleanAndSeedMongoDatabase(true);
    }
    res.json({ message: 'Database cleaned and reset to the 3 default accounts.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// CHILDREN PROFILES
// ============================================================================

apiRoutes.get('/children', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const isDoctor = isDoctorUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();

  if (!process.env.MONGODB_URI) {
    if (isAdmin || isDoctor) return res.json(dbStore.data.children);
    return res.json(dbStore.data.children.filter(c => c.parentId === userId));
  }
  try {
    const query = isAdmin || isDoctor ? {} : { parentId: userId };
    const children = await ChildProfile.find(query);
    res.json(children);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/children', async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const newChild = { _id: `child-${Date.now()}`, parentId: userId, ...req.body };
    dbStore.data.children.push(newChild);
    dbStore.save();
    return res.status(201).json(newChild);
  }
  try {
    const child = new ChildProfile({ ...req.body, parentId: userId });
    await child.save();
    res.status(201).json(child);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.put('/children/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const index = dbStore.data.children.findIndex(c => c._id === req.params.id);
    if (index !== -1) {
      if (!isAdmin && dbStore.data.children[index].parentId !== userId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
      dbStore.data.children[index] = { ...dbStore.data.children[index], ...req.body };
      dbStore.save();
      return res.json(dbStore.data.children[index]);
    }
    return res.status(404).json({ error: 'Child not found' });
  }
  try {
    const query = isAdmin ? { _id: req.params.id } : { _id: req.params.id, parentId: userId };
    const child = await ChildProfile.findOneAndUpdate(query, req.body, { new: true });
    if (!child) return res.status(404).json({ error: 'Child not found' });
    res.json(child);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/children/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const index = dbStore.data.children.findIndex(c => c._id === req.params.id);
    if (index !== -1) {
      if (!isAdmin && dbStore.data.children[index].parentId !== userId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
      dbStore.data.children.splice(index, 1);
      dbStore.data.documents = dbStore.data.documents.filter(d => d.childId !== req.params.id);
      dbStore.save();
      return res.json({ message: 'Child deleted' });
    }
    return res.status(404).json({ error: 'Child not found' });
  }
  try {
    const query = isAdmin ? { _id: req.params.id } : { _id: req.params.id, parentId: userId };
    const child = await ChildProfile.findOneAndDelete(query);
    if (!child) return res.status(404).json({ error: 'Child not found' });
    await HealthDocument.deleteMany({ childId: req.params.id });
    res.json({ message: 'Child deleted' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// HEALTH DOCUMENTS
// ============================================================================

apiRoutes.get('/documents', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const isDoctor = isDoctorUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    if (isAdmin || isDoctor) return res.json(dbStore.data.documents);
    return res.json(dbStore.data.documents.filter(d => d.uploadedBy === userId));
  }
  try {
    const query = isAdmin || isDoctor ? {} : { uploadedBy: userId };
    const docs = await HealthDocument.find(query);
    res.json(docs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.get('/documents/:childId', async (req: AuthRequest, res) => {
  if (!process.env.MONGODB_URI) {
    return res.json(dbStore.data.documents.filter(d => d.childId === req.params.childId));
  }
  try {
    const docs = await HealthDocument.find({ childId: req.params.childId });
    res.json(docs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/documents', upload.single('file'), async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  let fileData = req.body.fileData || '';
  if (req.file && req.file.buffer) {
    const mime = req.file.mimetype || 'application/octet-stream';
    fileData = `data:${mime};base64,${req.file.buffer.toString('base64')}`;
  }

  if (!process.env.MONGODB_URI) {
    const newDoc = {
      _id: `doc-${Date.now()}`,
      uploadedBy: userId,
      date: req.body.date || new Date().toLocaleDateString(),
      type: req.body.type || 'Other',
      title: req.body.title,
      childId: req.body.childId,
      fileData
    };
    dbStore.data.documents.push(newDoc);
    dbStore.save();
    return res.status(201).json(newDoc);
  }
  try {
    const doc = new HealthDocument({
      ...req.body,
      fileData,
      uploadedBy: userId
    });
    await doc.save();
    res.status(201).json(doc);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/documents/:id', async (req: AuthRequest, res) => {
  if (!process.env.MONGODB_URI) {
    dbStore.data.documents = dbStore.data.documents.filter(d => d._id !== req.params.id);
    dbStore.save();
    return res.status(200).json({ success: true });
  }
  try {
    await HealthDocument.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// CARE GUIDES
// ============================================================================

apiRoutes.get('/guides', async (req, res) => {
  if (!process.env.MONGODB_URI) return res.json(dbStore.data.guides);
  try {
    const guides = await CareGuide.find();
    res.json(guides);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/guides', async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const newGuide = { _id: `guide-${Date.now()}`, expertId: userId, ...req.body };
    dbStore.data.guides.unshift(newGuide);
    dbStore.save();
    return res.status(201).json(newGuide);
  }
  try {
    const guide = new CareGuide({ ...req.body, expertId: userId });
    await guide.save();
    res.status(201).json(guide);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.patch('/guides/:id', async (req: AuthRequest, res) => {
  if (!process.env.MONGODB_URI) {
    const idx = dbStore.data.guides.findIndex(g => g._id === req.params.id || g.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Guide not found' });
    dbStore.data.guides[idx] = { ...dbStore.data.guides[idx], ...req.body };
    dbStore.save();
    return res.json(dbStore.data.guides[idx]);
  }
  try {
    const updated = await CareGuide.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) return res.status(404).json({ error: 'Guide not found' });
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/guides/:id', async (req: AuthRequest, res) => {
  if (!process.env.MONGODB_URI) {
    dbStore.data.guides = dbStore.data.guides.filter(g => g._id !== req.params.id && g.id !== req.params.id);
    dbStore.save();
    return res.json({ message: 'Guide deleted' });
  }
  try {
    await CareGuide.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// APPOINTMENTS & EXPERTS
// ============================================================================

apiRoutes.get('/appointments', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const isDoctor = isDoctorUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();

  if (!process.env.MONGODB_URI) {
    let userAppts = dbStore.data.appointments;
    if (!isAdmin) {
      if (isDoctor) {
        userAppts = userAppts.filter(a => a.expertId === userId || a.expertId?._id === userId);
      } else {
        userAppts = userAppts.filter(a => a.parentId === userId || a.parentId?._id === userId);
      }
    }
    const populatedAppts = userAppts.map(a => {
      const expert = dbStore.data.users.find(u => u._id === a.expertId || u.id === a.expertId);
      const parent = dbStore.data.users.find(u => u._id === a.parentId || u.id === a.parentId);
      return {
        ...a,
        expertId: expert
          ? { _id: expert._id, name: expert.name, specialization: expert.specialization, phone: expert.phone }
          : a.expertId,
        parentInfo: parent ? { _id: parent._id, name: parent.name, email: parent.email } : undefined
      };
    });
    return res.json(populatedAppts);
  }

  try {
    const query = isAdmin ? {} : isDoctor ? { expertId: userId } : { parentId: userId };
    const appointments = await Appointment.find(query)
      .populate('expertId', 'name specialization phone workingHours')
      .populate('parentId', 'name email');
    res.json(appointments);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/appointments/emergency', async (req: AuthRequest, res) => {
  try {
    const roomId = `emergency-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    res.status(200).json({ roomId, message: 'Emergency room created' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/appointments', async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const newAppt = {
      _id: `appt-${Date.now()}`,
      ...req.body,
      parentId: req.body.parentId || userId,
      status: req.body.status || 'pending',
      createdAt: new Date().toISOString()
    };
    dbStore.data.appointments.push(newAppt);
    dbStore.save();
    return res.status(201).json(newAppt);
  }
  try {
    const appointment = new Appointment({
      ...req.body,
      parentId: req.body.parentId || userId,
      status: req.body.status || 'pending'
    });
    await appointment.save();
    res.status(201).json(appointment);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.patch('/appointments/:id/status', async (req: AuthRequest, res) => {
  const { status, dateTime, expertId } = req.body;
  const isAdmin = isAdminUser(req.user);
  const isDoctor = isDoctorUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();

  if (!process.env.MONGODB_URI) {
    const appt = dbStore.data.appointments.find(a => a._id === req.params.id);
    if (!appt) return res.status(404).json({ error: 'Appointment not found' });
    if (status !== undefined) appt.status = status;
    if (dateTime !== undefined) appt.dateTime = dateTime;
    if (expertId !== undefined) appt.expertId = expertId;
    dbStore.save();
    return res.json(appt);
  }
  try {
    const query = isAdmin
      ? { _id: req.params.id }
      : isDoctor
      ? { _id: req.params.id, expertId: userId }
      : { _id: req.params.id, parentId: userId };

    const updates: any = {};
    if (status !== undefined) updates.status = status;
    if (dateTime !== undefined) updates.dateTime = dateTime;
    if (expertId !== undefined) updates.expertId = expertId;

    const appointment = await Appointment.findOneAndUpdate(query, updates, { new: true })
      .populate('expertId', 'name specialization phone workingHours')
      .populate('parentId', 'name email');
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    res.json(appointment);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/appointments/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const hardDelete = req.query.hard === 'true' || isAdmin;
  const userId = (req.user._id || req.user.id)?.toString();

  if (!process.env.MONGODB_URI) {
    const idx = dbStore.data.appointments.findIndex(a => a._id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Appointment not found' });
    if (hardDelete) {
      dbStore.data.appointments.splice(idx, 1);
    } else {
      dbStore.data.appointments[idx].status = 'cancelled';
    }
    dbStore.save();
    return res.json({ message: hardDelete ? 'Appointment deleted' : 'Appointment cancelled' });
  }
  try {
    if (hardDelete) {
      const deleted = await Appointment.findByIdAndDelete(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Appointment not found' });
      return res.json({ message: 'Appointment deleted permanently' });
    }
    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.id, parentId: userId },
      { status: 'cancelled' },
      { new: true }
    );
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    res.json({ message: 'Appointment cancelled successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.get('/experts', async (req: AuthRequest, res) => {
  if (!process.env.MONGODB_URI) {
    const experts = dbStore.data.users
      .filter(u => u.role === 'Medical Expert' || u.isDoctor || u.accountType === 'doctor')
      .map(u => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        specialization: u.specialization || 'Medical Specialist',
        phone: u.phone,
        workingHours: u.workingHours || { start: '09:00', end: '17:00' }
      }));
    return res.json(experts);
  }
  try {
    const experts = await User.find({
      $or: [{ role: 'Medical Expert' }, { isDoctor: true }, { accountType: 'doctor' }]
    }).select('name email specialization phone workingHours');
    res.json(experts);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.get('/experts/:id/booked', async (req: AuthRequest, res) => {
  const expertId = req.params.id;
  if (!process.env.MONGODB_URI) {
    const booked = dbStore.data.appointments
      .filter(
        a =>
          (a.expertId === expertId || (a.expertId && a.expertId._id === expertId)) &&
          a.status !== 'cancelled' &&
          a.status !== 'rejected'
      )
      .map(a => a.dateTime);
    return res.json(booked);
  }
  try {
    const appts = await Appointment.find({
      expertId,
      status: { $nin: ['cancelled', 'rejected'] }
    }).select('dateTime');
    res.json(appts.map(a => a.dateTime));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// COMMUNITY (FORUM POSTS & COMMENTS)
// ============================================================================

apiRoutes.get('/forum', async (req, res) => {
  if (!process.env.MONGODB_URI) {
    const doctorUsers = dbStore.data.users.filter(u => isDoctorUser(u));
    const doctorEmails = new Set(doctorUsers.map(u => u.email?.toLowerCase()));
    const doctorIds = new Set(doctorUsers.map(u => (u._id || u.id)?.toString()));
    const specByEmail = new Map(doctorUsers.map(u => [u.email?.toLowerCase(), u.specialization || 'Medical Specialist']));
    const specById = new Map(doctorUsers.map(u => [(u._id || u.id)?.toString(), u.specialization || 'Medical Specialist']));

    const enriched = dbStore.data.forumPosts.map(p => {
      const pIsDoc = Boolean(
        p.creatorIsDoctor ||
        (p.creatorEmail && doctorEmails.has(p.creatorEmail.toLowerCase())) ||
        (p.userId && doctorIds.has(p.userId.toString()))
      );
      const pSpec =
        (p.creatorEmail && specByEmail.get(p.creatorEmail.toLowerCase())) ||
        (p.userId && specById.get(p.userId.toString())) ||
        undefined;
      return {
        ...p,
        img: p.img && !p.img.startsWith('blob:') ? p.img : '',
        creatorIsDoctor: pIsDoc,
        creatorSpecialization: pIsDoc ? pSpec : undefined,
        comments: (p.comments || []).map((c: any) => {
          const cIsDoc = Boolean(
            c.creatorIsDoctor ||
            (c.creatorEmail && doctorEmails.has(c.creatorEmail.toLowerCase())) ||
            (c.userId && doctorIds.has(c.userId.toString()))
          );
          const cSpec =
            (c.creatorEmail && specByEmail.get(c.creatorEmail.toLowerCase())) ||
            (c.userId && specById.get(c.userId.toString())) ||
            undefined;
          return {
            ...c,
            creatorIsDoctor: cIsDoc,
            creatorSpecialization: cIsDoc ? cSpec : undefined
          };
        })
      };
    });
    return res.json(enriched);
  }
  try {
    const [posts, doctors] = await Promise.all([
      ForumPost.find({}).sort({ createdAt: -1 }).lean(),
      User.find({
        $or: [{ role: 'Medical Expert' }, { isDoctor: true }, { accountType: 'doctor' }]
      })
        .select('_id email name specialization')
        .lean()
    ]);

    const doctorEmails = new Set(doctors.map((d: any) => d.email?.toLowerCase()));
    const doctorIds = new Set(doctors.map((d: any) => d._id?.toString()));
    const specByEmail = new Map(
      doctors.map((d: any) => [d.email?.toLowerCase(), d.specialization || 'Medical Specialist'])
    );
    const specById = new Map(
      doctors.map((d: any) => [d._id?.toString(), d.specialization || 'Medical Specialist'])
    );
    const nameByEmail = new Map(doctors.map((d: any) => [d.email?.toLowerCase(), d.name]));

    const enriched = posts.map((p: any) => {
      const emailKey = p.creatorEmail?.toLowerCase();
      const idKey = p.userId?.toString();
      const pIsDoc = Boolean(
        p.creatorIsDoctor ||
          (emailKey && doctorEmails.has(emailKey)) ||
          (idKey && doctorIds.has(idKey))
      );
      const pSpec =
        (emailKey && specByEmail.get(emailKey)) || (idKey && specById.get(idKey)) || undefined;

      return {
        ...p,
        img: p.img && !p.img.startsWith('blob:') ? p.img : '',
        creatorName: p.creatorName || (emailKey && nameByEmail.get(emailKey)) || p.creatorEmail,
        creatorIsDoctor: pIsDoc,
        creatorSpecialization: pIsDoc ? pSpec : undefined,
        comments: (p.comments || []).map((c: any) => {
          const cEmailKey = c.creatorEmail?.toLowerCase();
          const cIdKey = c.userId?.toString();
          const cIsDoc = Boolean(
            c.creatorIsDoctor ||
              (cEmailKey && doctorEmails.has(cEmailKey)) ||
              (cIdKey && doctorIds.has(cIdKey))
          );
          const cSpec =
            (cEmailKey && specByEmail.get(cEmailKey)) ||
            (cIdKey && specById.get(cIdKey)) ||
            undefined;
          return {
            ...c,
            creatorName:
              c.creatorName || (cEmailKey && nameByEmail.get(cEmailKey)) || c.creatorEmail,
            creatorIsDoctor: cIsDoc,
            creatorSpecialization: cIsDoc ? cSpec : undefined
          };
        })
      };
    });

    res.json(enriched);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/forum', async (req: AuthRequest, res) => {
  const isDoctor = isDoctorUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const newPost = {
      _id: `post-${Date.now()}`,
      userId,
      likes: [],
      comments: [],
      creatorName: req.user.name,
      creatorEmail: req.user.email,
      creatorIsDoctor: isDoctor,
      createdAt: new Date().toISOString(),
      ...req.body
    };
    dbStore.data.forumPosts.unshift(newPost);
    dbStore.save();
    return res.status(201).json(newPost);
  }
  try {
    const post = new ForumPost({
      ...req.body,
      userId,
      creatorName: req.user.name,
      creatorEmail: req.user.email,
      creatorIsDoctor: isDoctor
    });
    await post.save();
    res.status(201).json(post);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.patch('/forum/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const post = dbStore.data.forumPosts.find(
      p => p._id === req.params.id || p.id === req.params.id || p._id?.toString() === req.params.id
    );
    if (!post) return res.status(404).json({ message: 'Not found' });
    if (!isAdmin && post.userId !== userId && post.creatorEmail !== req.user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (req.body.content !== undefined) post.content = req.body.content;
    if (req.body.img !== undefined) post.img = req.body.img;
    dbStore.save();
    return res.json(post);
  }
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });
    if (!isAdmin && post.userId.toString() !== userId && post.creatorEmail !== req.user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (req.body.content !== undefined) post.content = req.body.content;
    if (req.body.img !== undefined) post.img = req.body.img;
    await post.save();
    res.json(post);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/forum/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const idx = dbStore.data.forumPosts.findIndex(
      p => p._id === req.params.id || p.id === req.params.id || p._id?.toString() === req.params.id
    );
    if (idx !== -1) {
      if (
        !isAdmin &&
        dbStore.data.forumPosts[idx].userId !== userId &&
        dbStore.data.forumPosts[idx].creatorEmail !== req.user.email
      ) {
        return res.status(403).json({ message: 'Not authorized' });
      }
      dbStore.data.forumPosts.splice(idx, 1);
      dbStore.save();
      return res.json({ message: 'Post deleted' });
    }
    return res.status(404).json({ message: 'Not found' });
  }
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });
    if (!isAdmin && post.userId.toString() !== userId && post.creatorEmail !== req.user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await post.deleteOne();
    res.json({ message: 'Deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/forum/:id/like', async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const post = dbStore.data.forumPosts.find(
      p => p._id === req.params.id || p.id === req.params.id || p._id?.toString() === req.params.id
    );
    if (!post) return res.status(404).json({ message: 'Not found' });
    if (post.likes.includes(userId)) {
      post.likes = post.likes.filter((id: string) => id !== userId);
    } else {
      post.likes.push(userId);
    }
    dbStore.save();
    return res.json(post);
  }
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });

    const likeIndex = post.likes.indexOf(userId);
    if (likeIndex > -1) {
      post.likes.splice(likeIndex, 1);
    } else {
      post.likes.push(userId);
    }
    await post.save();
    res.json(post);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/forum/:id/comment', async (req: AuthRequest, res) => {
  const isDoctor = isDoctorUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const post = dbStore.data.forumPosts.find(
      p => p._id === req.params.id || p.id === req.params.id || p._id?.toString() === req.params.id
    );
    if (!post) return res.status(404).json({ message: 'Not found' });
    const newComment = {
      _id: `comment-${Date.now()}`,
      userId,
      creatorEmail: req.user.email || req.body.creatorEmail,
      creatorName: req.user.name,
      creatorIsDoctor: isDoctor,
      content: req.body.content,
      createdAt: new Date().toISOString()
    };
    post.comments.push(newComment);
    dbStore.save();
    return res.status(201).json(post);
  }
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });

    post.comments.push({
      userId,
      creatorEmail: req.user.email || req.body.creatorEmail,
      creatorName: req.user.name,
      creatorIsDoctor: isDoctor,
      content: req.body.content
    });
    await post.save();
    res.status(201).json(post);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.patch('/forum/:id/comment/:commentId', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const post = dbStore.data.forumPosts.find(
      p => p._id === req.params.id || p.id === req.params.id || p._id?.toString() === req.params.id
    );
    if (!post) return res.status(404).json({ message: 'Not found' });
    const comment = post.comments.find(
      (c: any) =>
        c._id === req.params.commentId ||
        c._id?.toString() === req.params.commentId ||
        c.id === req.params.commentId
    );
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    if (!isAdmin && comment.userId !== userId && comment.creatorEmail !== req.user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    comment.content = req.body.content;
    dbStore.save();
    return res.json(post);
  }
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });
    const comment: any = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    if (!isAdmin && comment.userId !== userId && comment.creatorEmail !== req.user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    comment.content = req.body.content;
    await post.save();
    res.json(post);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/forum/:id/comment/:commentId', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const post = dbStore.data.forumPosts.find(
      p => p._id === req.params.id || p.id === req.params.id || p._id?.toString() === req.params.id
    );
    if (!post) return res.status(404).json({ message: 'Not found' });
    const cIdx = post.comments.findIndex(
      (c: any) =>
        c._id === req.params.commentId ||
        c._id?.toString() === req.params.commentId ||
        c.id === req.params.commentId
    );
    if (cIdx !== -1) {
      if (
        !isAdmin &&
        post.comments[cIdx].userId !== userId &&
        post.comments[cIdx].creatorEmail !== req.user.email
      ) {
        return res.status(403).json({ message: 'Not authorized' });
      }
      post.comments.splice(cIdx, 1);
      dbStore.save();
      return res.json(post);
    }
    return res.status(404).json({ message: 'Comment not found' });
  }
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Not found' });

    const comment: any = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    if (!isAdmin && comment.userId !== userId && comment.creatorEmail !== req.user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    comment.deleteOne();
    await post.save();
    res.json(post);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// COMMUNITY (EQUIPMENT EXCHANGE / SALES)
// ============================================================================

apiRoutes.get('/equipment', async (req, res) => {
  if (!process.env.MONGODB_URI) {
    return res.json(
      dbStore.data.equipment.map(e => ({
        ...e,
        img: e.img && !e.img.startsWith('blob:') ? e.img : ''
      }))
    );
  }
  try {
    const listings = await EquipmentListing.find({}).sort({ createdAt: -1 }).lean();
    res.json(
      listings.map((e: any) => ({
        ...e,
        img: e.img && !e.img.startsWith('blob:') ? e.img : ''
      }))
    );
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.post('/equipment', async (req: AuthRequest, res) => {
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const newItem = {
      _id: `equip-${Date.now()}`,
      userId,
      creatorEmail: req.user.email,
      ...req.body
    };
    dbStore.data.equipment.push(newItem);
    dbStore.save();
    return res.status(201).json(newItem);
  }
  try {
    const listing = new EquipmentListing({
      ...req.body,
      userId,
      creatorEmail: req.user.email
    });
    await listing.save();
    res.status(201).json(listing);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.patch('/equipment/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const idx = dbStore.data.equipment.findIndex(e => e._id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Not found' });
    if (
      !isAdmin &&
      dbStore.data.equipment[idx].userId !== userId &&
      dbStore.data.equipment[idx].creatorEmail !== req.user.email
    ) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    dbStore.data.equipment[idx] = { ...dbStore.data.equipment[idx], ...req.body };
    dbStore.save();
    return res.json(dbStore.data.equipment[idx]);
  }
  try {
    const listing = await EquipmentListing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Not found' });
    if (
      !isAdmin &&
      listing.userId.toString() !== userId &&
      listing.creatorEmail !== req.user.email
    ) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    Object.assign(listing, req.body);
    await listing.save();
    res.json(listing);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRoutes.delete('/equipment/:id', async (req: AuthRequest, res) => {
  const isAdmin = isAdminUser(req.user);
  const userId = (req.user._id || req.user.id)?.toString();
  if (!process.env.MONGODB_URI) {
    const idx = dbStore.data.equipment.findIndex(e => e._id === req.params.id);
    if (idx !== -1) {
      if (
        !isAdmin &&
        dbStore.data.equipment[idx].userId !== userId &&
        dbStore.data.equipment[idx].creatorEmail !== req.user.email
      ) {
        return res.status(403).json({ message: 'Not authorized' });
      }
      dbStore.data.equipment.splice(idx, 1);
      dbStore.save();
      return res.json({ message: 'Listing deleted' });
    }
    return res.status(404).json({ message: 'Not found' });
  }
  try {
    const listing = await EquipmentListing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Not found' });
    if (
      !isAdmin &&
      listing.userId.toString() !== userId &&
      listing.creatorEmail !== req.user.email
    ) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await listing.deleteOne();
    res.json({ message: 'Deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
