import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const UserSchema = new mongoose.Schema({
  name: { type: String },
  email: { type: String, unique: true },
  password: { type: String },
  role: { type: String },
  isDoctor: { type: Boolean },
  accountType: { type: String },
  emailVerified: { type: Boolean }
}, { strict: false });

const User = mongoose.model('User', UserSchema);

async function seed() {
  if (!process.env.MONGODB_URI) {
    console.log("No MONGODB_URI found");
    return;
  }
  
  await mongoose.connect(process.env.MONGODB_URI);
  
  const email = process.env.SEED_DOCTOR_EMAIL || "doctor@ability.com";
  const rawPassword = process.env.SEED_DOCTOR_PASSWORD;
  if (!rawPassword) {
    console.log("Please set SEED_DOCTOR_PASSWORD in environment variables.");
    process.exit(1);
  }
  const existing = await User.findOne({ email });
  
  if (existing) {
    console.log("Doctor already exists, updating...");
    existing.isDoctor = true;
    existing.accountType = 'doctor';
    existing.role = 'Medical Expert';
    existing.emailVerified = true;
    existing.password = await bcrypt.hash(rawPassword, 10);
    await existing.save();
  } else {
    console.log("Creating doctor...");
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    await User.create({
      name: "Test Doctor",
      email: email,
      password: hashedPassword,
      role: "Medical Expert",
      isDoctor: true,
      accountType: "doctor",
      emailVerified: true
    });
  }
  
  console.log("Doctor seeded successfully");
  process.exit(0);
}

seed();
