import express from 'express';
import { register, login, logout, verifyEmail, forgotPassword, resetPassword, resendVerificationEmail, sendTokenResponse } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { User } from '../models/User.js';

export const authRoutes = express.Router();

authRoutes.post('/register', register);
authRoutes.post('/login', login);
authRoutes.get('/logout', protect, logout);
authRoutes.post('/verify-email', verifyEmail);
authRoutes.post('/resend-verification', resendVerificationEmail);
authRoutes.post('/forgot-password', forgotPassword);
authRoutes.post('/reset-password', resetPassword);

// Route to get the current logged-in user profile
authRoutes.get('/me', protect, (req: any, res) => {
  res.status(200).json({ success: true, data: req.user });
});
