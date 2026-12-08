import mongoose from 'mongoose';

const AppointmentSchema = new mongoose.Schema({
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expertId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  dateTime: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'scheduled', 'completed', 'cancelled', 'rejected'], default: 'pending' },
  roomId: { type: String }
}, { timestamps: true });

export const Appointment = mongoose.model('Appointment', AppointmentSchema);
