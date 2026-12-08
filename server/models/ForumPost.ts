import mongoose from 'mongoose';

const ForumPostSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  creatorEmail: { type: String, required: true },
  creatorName: { type: String },
  creatorIsDoctor: { type: Boolean, default: false },
  content: { type: String, required: true },
  img: { type: String },
  likes: [{ type: String }],
  comments: [{ 
    userId: { type: String },
    creatorEmail: { type: String },
    creatorName: { type: String },
    creatorIsDoctor: { type: Boolean, default: false },
    content: { type: String },
    createdAt: { type: Date, default: Date.now }
  }],
  category: { type: String }
}, { timestamps: true });

export const ForumPost = mongoose.model('ForumPost', ForumPostSchema);
