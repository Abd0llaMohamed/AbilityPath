import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { 
    type: String, 
    required: true, 
    unique: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please fill a valid email address'] 
  },
  password: { type: String, required: true, minlength: 4, select: false },
  role: { type: String, enum: ['Parent', 'Medical Expert', 'Admin'], default: 'Parent' },
  // For Experts
  specialization: { type: String },
  availability: [{ type: String }],
  phone: { type: String },
  workingHours: {
    start: { type: String, default: '09:00' },
    end: { type: String, default: '17:00' }
  },
  // For Admins
  permissions: [{ type: String }],
  isDoctor: { type: Boolean, default: false },
  accountType: { type: String, enum: ['parent', 'doctor', 'admin'], default: 'parent' },
  emailVerified: { type: Boolean, default: false },
  emailVerifiedAt: { type: Date },
  verificationToken: { type: String },
  verificationTokenExpires: { type: Date },
  resetPasswordToken: { type: String },
  resetPasswordExpire: { type: Date },
}, { timestamps: true });

// Pre-save hook to encrypt password
UserSchema.pre('save', async function(this: any) {
  if (!this.isModified('password')) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Method to compare entered password with hashed password
UserSchema.methods.matchPassword = async function(enteredPassword: string) {
  return await bcrypt.compare(enteredPassword, this.password);
};

export const User = mongoose.model('User', UserSchema);
