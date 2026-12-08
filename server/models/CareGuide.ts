import mongoose from 'mongoose';

const CareGuideSchema = new mongoose.Schema({
  expertId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  title: { type: String, required: true },
  content: { type: String, required: true },
  category: { type: String, required: true },
  mediaUrls: [{ type: String }], // Optional videos or images
  type: { type: String },
  min: { type: String },
  img: { type: String },
  videoId: { type: String },
  author: { type: String },
  tags: [{ type: String }],
}, { timestamps: true });

export const CareGuide = mongoose.model('CareGuide', CareGuideSchema);
