import mongoose from 'mongoose';

const ChildProfileSchema = new mongoose.Schema({
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  dateOfBirth: { type: Date, required: true },
  diagnosis: [{ type: String }],
  allergies: [{ type: String }],
  medications: [{ 
    name: String, 
    dosage: String, 
    schedule: String 
  }]
}, { timestamps: true });

export const ChildProfile = mongoose.model('ChildProfile', ChildProfileSchema);
