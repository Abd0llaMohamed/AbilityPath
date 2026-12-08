import { Request, Response } from 'express';
import { User } from '../models/User.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendEmail } from '../utils/email.js';
import { dbStore } from '../store.js';

const JWT_SECRET = process.env.JWT_SECRET || 'ability-path-super-secret-key';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '30d';

const FIXED_SEEDED_EMAILS = new Set([
  'admin@ability.com',
  'doctor@ability.com',
  'parent@ability.com'
]);

export const getBaseUrl = (req: Request) => {
  if (req.headers.origin) return req.headers.origin;
  if (req.headers.referer) {
    try {
      const url = new URL(req.headers.referer);
      return url.origin;
    } catch (e) {
      // ignore
    }
  }
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const protocol = req.headers['x-forwarded-proto'] || req.protocol;
  const host = req.headers['x-forwarded-host'] || req.get('host');
  if (!host) return 'http://localhost:3000';
  return `${protocol}://${host}`;
};

export const sendVerificationEmailToUser = async (user: any, req: Request) => {
  const rawToken = crypto.randomBytes(20).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.verificationToken = hashedToken;
  user.verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  await user.save();

  const verifyUrl = `${getBaseUrl(req)}/verify-email/${rawToken}`;
  const html = `
    <p>Hello <strong>${user.name}</strong>,</p>
    <p>Thank you for registering with <strong>AbilityPath</strong>. Please confirm and authorize your email address by clicking the button below so you can sign in to your account:</p>
    <p style="text-align: center;">
      <a href="${verifyUrl}" class="btn">Verify & Authorize Email</a>
    </p>
    <p class="btn-fallback">If the button above does not work, copy and paste this link into your browser:<br/>${verifyUrl}</p>
    <p>This verification link is valid for 24 hours.</p>
  `;

  await sendEmail({
    to: user.email,
    subject: 'Verify & Authorize Your Email - AbilityPath',
    html
  });
};

export const sendTokenResponse = (user: any, statusCode: number, res: Response) => {
  const userId = (user._id || user.id)?.toString();
  const token = jwt.sign(
    {
      id: userId,
      role: user.role,
      name: user.name,
      email: user.email,
      isDoctor: user.isDoctor,
      accountType: user.accountType
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRE as any }
  );

  res.status(statusCode).json({
    success: true,
    token,
    user: {
      _id: userId,
      id: userId,
      name: user.name,
      email: user.email,
      role: user.role,
      isDoctor: Boolean(user.isDoctor || user.role === 'Medical Expert' || user.accountType === 'doctor'),
      accountType:
        user.accountType ||
        (user.role === 'Admin' ? 'admin' : user.role === 'Medical Expert' ? 'doctor' : 'parent'),
      specialization: user.specialization,
      phone: user.phone,
      workingHours: user.workingHours,
      emailVerified: Boolean(user.emailVerified)
    }
  });
};

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    if (!password || password.length < 4) {
      return res.status(400).json({ success: false, error: 'Password must be at least 4 characters long.' });
    }

    // All new sign-ups start as Parent / Patient by default; Admin can upgrade them to Doctor
    const assignedRole = 'Parent';
    const isDoctor = false;
    const accountType = 'parent';

    if (!process.env.MONGODB_URI) {
      const existingUser = dbStore.data.users.find(u => u.email.toLowerCase() === normalizedEmail);
      if (existingUser) {
        return res.status(400).json({ success: false, error: 'This email is already registered. Please sign in.' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const id = `user-${Date.now()}`;
      const newUser = {
        _id: id,
        id,
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role: assignedRole as any,
        accountType: accountType as any,
        isDoctor,
        emailVerified: false,
        createdAt: new Date().toISOString()
      };
      dbStore.data.users.push(newUser);
      dbStore.save();

      return res.status(201).json({
        success: true,
        requiresVerification: true,
        message: 'Account created! Please check your email inbox to verify and authorize your account before signing in.'
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'This email is already registered. Please sign in.' });
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: assignedRole,
      accountType,
      isDoctor,
      emailVerified: false
    });

    try {
      await sendVerificationEmailToUser(user, req);
    } catch (emailErr: any) {
      console.error('Error sending verification email on register:', emailErr);
      // Delete the unverified user if the email failed so they can retry cleanly, or keep it so they can resend
      return res.status(500).json({
        success: false,
        error: `Account created, but verification email could not be sent: ${emailErr.message || 'SMTP Error'}. You can try resending the verification link from the login page.`
      });
    }

    return res.status(201).json({
      success: true,
      requiresVerification: true,
      message: `Verification email sent to ${normalizedEmail}! Please check your inbox (and spam folder) and click the verification link to activate your account.`
    });
  } catch (error: any) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, error: 'This email is already registered. Please sign in.' });
    }
    res.status(500).json({ success: false, error: error.message });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ success: false, error: 'Please provide an email and password' });
    }

    if (!process.env.MONGODB_URI) {
      const user = dbStore.data.users.find(u => u.email.toLowerCase() === normalizedEmail);
      if (!user) {
        return res.status(401).json({ success: false, error: 'Invalid email or password.' });
      }
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ success: false, error: 'Invalid email or password.' });
      }
      if (!user.emailVerified && !FIXED_SEEDED_EMAILS.has(normalizedEmail)) {
        return res.status(401).json({
          success: false,
          unverified: true,
          error: 'Your email address is not verified yet. Please check your inbox and click the verification link.'
        });
      }
      return sendTokenResponse(user, 200, res);
    }

    const user: any = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    // Ensure the 3 fixed default accounts are always verified, while all other emails must verify via link
    if (FIXED_SEEDED_EMAILS.has(normalizedEmail) && !user.emailVerified) {
      user.emailVerified = true;
      user.emailVerifiedAt = new Date();
      await user.save();
    }

    if (!user.emailVerified) {
      return res.status(401).json({
        success: false,
        unverified: true,
        error: 'Your email address has not been verified yet. Please check your email inbox for the confirmation link, or click below to resend it.'
      });
    }

    sendTokenResponse(user, 200, res);
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const logout = async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {},
    message: 'User logged out successfully.'
  });
};

export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ success: false, error: 'Token is required' });
    }
    if (!process.env.MONGODB_URI) {
      return res.status(200).json({ success: true, message: 'Email verified successfully' });
    }
    const verificationTokenHashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      verificationToken: verificationTokenHashed,
      verificationTokenExpires: { $gt: Date.now() }
    });
    if (!user) {
      return res.status(400).json({ success: false, error: 'Invalid or expired verification token. Please request a new verification link from the login page.' });
    }
    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();
    res.status(200).json({
      success: true,
      message: 'Email verified and authorized successfully! You can now sign in.'
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ success: false, error: 'Please provide an email' });
    }
    if (!process.env.MONGODB_URI) {
      return res.status(200).json({ success: true, message: 'If an account exists for that email, we have sent password reset instructions.' });
    }
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(200).json({ success: true, message: 'If an account exists for that email, we have sent password reset instructions.' });
    }
    const resetToken = crypto.randomBytes(20).toString('hex');
    const resetTokenHashed = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordToken = resetTokenHashed;
    user.resetPasswordExpire = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();
    const resetUrl = `${getBaseUrl(req)}/reset-password/${resetToken}`;
    const message = `
      <h1>Password Reset Request</h1>
      <p>You requested a password reset. Please click the link below to reset your password:</p>
      <a href="${resetUrl}" class="btn">Reset Password</a>
      <p class="btn-fallback">Or copy this link: ${resetUrl}</p>
    `;
    try {
      await sendEmail({
        to: user.email,
        subject: 'Password Reset Token - AbilityPath',
        html: message
      });
      res.status(200).json({ success: true, message: 'Email sent' });
    } catch (err: any) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save();
      return res.status(500).json({ success: false, error: 'Email could not be sent: ' + (err.message || err) });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, error: 'Please provide token and new password' });
    }
    if (password.length < 4) {
      return res.status(400).json({ success: false, error: 'Password must be at least 4 characters long' });
    }
    if (!process.env.MONGODB_URI) {
      return res.status(400).json({ success: false, error: 'Invalid or expired token' });
    }
    const resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() }
    });
    if (!user) {
      return res.status(400).json({ success: false, error: 'Invalid or expired token' });
    }
    user.password = password;
    user.emailVerified = true;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();
    sendTokenResponse(user, 200, res);
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const resendVerificationEmail = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ success: false, error: 'Please enter your email address.' });
    }
    if (!process.env.MONGODB_URI) {
      return res.status(200).json({ success: true, message: 'Verification email sent.' });
    }
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, error: 'No account found with that email address.' });
    }
    if (user.emailVerified) {
      return res.status(200).json({ success: true, message: 'This email is already verified. You can sign in now.' });
    }
    await sendVerificationEmailToUser(user, req);
    res.status(200).json({
      success: true,
      message: `A new verification link has been sent to ${normalizedEmail}. Please check your inbox.`
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to send verification email: ' + (error.message || 'SMTP Error')
    });
  }
};
