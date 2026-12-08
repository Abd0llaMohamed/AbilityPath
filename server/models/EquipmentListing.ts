import mongoose from 'mongoose';

const EquipmentListingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  creatorEmail: { type: String },
  title: { type: String, required: true },
  description: { type: String },
  location: { type: String },
  contact: { type: String },
  condition: { type: String, enum: ['New', 'Like New', 'Good', 'Fair'], required: true },
  img: { type: String },
  status: { type: String, enum: ['Available', 'Claimed', 'Pending Approval'], default: 'Available' },
  needsApproval: { type: Boolean, default: false }
}, { timestamps: true });

export const EquipmentListing = mongoose.model('EquipmentListing', EquipmentListingSchema);
