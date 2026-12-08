import mongoose from 'mongoose';

const HealthDocumentSchema = new mongoose.Schema({
  childId: { type: String, required: true },
  title: { type: String, required: true },
  encryptedPath: { type: String },
  fileData: { type: String },
  type: { type: String },
  uploadedBy: { type: String },
  uploadDate: { type: Date, default: Date.now },
  category: { type: String, default: 'Other' },
  date: { type: String }
}, { timestamps: true });

export const HealthDocument = mongoose.model('HealthDocument', HealthDocumentSchema);
