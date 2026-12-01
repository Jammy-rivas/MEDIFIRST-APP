const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { Resend } = require('resend');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const { logSystemEvent, sanitizeDeviceName } = require('../utils/systemLogger');

// Helper: Generate JWT Token
const generateToken = (user) => {
  return jwt.sign(
    { userId: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Helper: Send Email
// Priority: Gmail SMTP (works for any recipient) → Resend → Ethereal (local dev)
const sendEmail = async ({ to, subject, html }) => {
  // ── 1. Gmail SMTP — works for ANY recipient, no free-tier limits ──
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS, // Gmail App Password (16 chars, not your login password)
      },
    });

    await transporter.sendMail({
      from: `"MediFirst" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
    console.log('Email sent via Gmail SMTP to:', to);
    return;
  }

  // ── 2. Resend (free tier: only delivers to your own account email) ──
  if (process.env.RESEND_API_KEY) {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: 'MediFirst <onboarding@resend.dev>',
      to,
      subject,
      html,
    });
    console.log('Email sent via Resend to:', to);
    return;
  }

  // ── 3. Ethereal (local dev only — no real delivery) ──
  console.warn('No EMAIL_USER/EMAIL_PASS or RESEND_API_KEY set — using Ethereal (local dev only)');
  const testAccount = await nodemailer.createTestAccount();
  const transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: { user: testAccount.user, pass: testAccount.pass },
  });

  const info = await transporter.sendMail({
    from: '"MediFirst" <noreply@medifirst.com>',
    to,
    subject,
    html,
  });
  console.log('Ethereal preview URL:', nodemailer.getTestMessageUrl(info));
};

// ─────────────────────────────────────────────────────────────────────────────
// In-memory store for registration OTP codes (email → { code, expires, userData })
// ─────────────────────────────────────────────────────────────────────────────
const pendingRegistrations = new Map();

// Cleanup expired entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of pendingRegistrations) {
    if (val.expires < now) pendingRegistrations.delete(key);
  }
}, 10 * 60 * 1000);

// POST /api/auth/send-register-otp
// Send a 6-digit verification code to the email before registration
exports.sendRegisterOtp = async (req, res) => {
  try {
    const { email, firstName, lastName, password } = req.body;
    if (!email || !firstName || !lastName || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    const trimmedEmail = email.toLowerCase().trim();

    // Check if email already registered
    const existingEmail = await User.findOne({ email: trimmedEmail });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'Email already registered. Please use a different email.' });
    }

    // Check duplicate name
    const existingName = await User.findOne({
      firstName: { $regex: new RegExp(`^${firstName.trim()}$`, 'i') },
      lastName: { $regex: new RegExp(`^${lastName.trim()}$`, 'i') },
    });
    if (existingName) {
      return res.status(400).json({
        success: false,
        message: `The name "${firstName} ${lastName}" is already registered. Each full name must be unique.`,
      });
    }

    // Generate 6-digit code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Store pending registration (expires in 10 minutes)
    pendingRegistrations.set(trimmedEmail, {
      code: otpCode,
      expires: Date.now() + 10 * 60 * 1000,
      userData: { firstName, lastName, email: trimmedEmail, password },
    });

    // Send verification email
    await sendEmail({
      to: trimmedEmail,
      subject: 'MediFirst — Email Verification Code',
      html: `
        <div style="margin:0;padding:0;background:#f4f5f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <div style="max-width:480px;margin:0 auto;padding:32px 16px;">

            <!-- Card -->
            <div style="background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.06);">

              <!-- Header -->
              <div style="background:#e74c3c;padding:26px 28px;text-align:center;">
                <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;letter-spacing:-0.3px;">Verify Your Email</h1>
                <p style="color:rgba(255,255,255,0.85);margin:6px 0 0;font-size:13px;">Account registration verification code</p>
              </div>

              <!-- Body -->
              <div style="padding:28px;">
                <p style="color:#555;margin:0 0 6px;font-size:14px;">Hi <strong style="color:#1a1a2e;">${firstName}</strong>,</p>
                <p style="color:#888;margin:0 0 22px;font-size:13px;line-height:1.6;">
                  Use the code below to verify your email and complete your MediFirst registration.
                </p>

                <!-- Verification code box -->
                <div style="background:#fdecea;border-radius:14px;padding:24px 20px;text-align:center;">
                  <div style="font-size:34px;font-weight:900;letter-spacing:10px;color:#e74c3c;line-height:1;">${otpCode}</div>
                </div>

                <p style="color:#999;font-size:12px;margin:18px 0 0;text-align:center;">
                  This code expires in <strong style="color:#666;">10 minutes</strong>.
                </p>
              </div>

              <!-- Footer -->
              <div style="border-top:1px solid #f0f0f0;padding:16px 28px;text-align:center;">
                <p style="color:#bbb;font-size:11px;margin:0;">
                  Didn't request this? You can safely ignore this email.
                </p>
              </div>
            </div>

            <p style="color:#ccc;font-size:11px;text-align:center;margin:20px 0 0;">MediFirst · First Aid &amp; Emergency App</p>
          </div>
        </div>
      `,
    });

    return res.status(200).json({ success: true, message: 'Verification code sent to your email.' });
  } catch (error) {
    console.error('Send register OTP error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send verification code. Please try again.' });
  }
};

// POST /api/auth/verify-register-otp
// Verify the 6-digit code and complete registration
exports.verifyRegisterOtp = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Email and code are required.' });
    }

    const trimmedEmail = email.toLowerCase().trim();
    const pending = pendingRegistrations.get(trimmedEmail);

    if (!pending || pending.expires < Date.now()) {
      pendingRegistrations.delete(trimmedEmail);
      return res.status(400).json({ success: false, message: 'Code expired. Please request a new one.' });
    }

    if (pending.code !== String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Incorrect code. Please check and try again.' });
    }

    // Code verified — create the user account
    const { firstName, lastName, password } = pending.userData;

    // Double-check email not taken (race condition guard)
    const existingEmail = await User.findOne({ email: trimmedEmail });
    if (existingEmail) {
      pendingRegistrations.delete(trimmedEmail);
      return res.status(400).json({ success: false, message: 'Email already registered.' });
    }

    const user = await User.create({
      firstName,
      lastName,
      email: trimmedEmail,
      password,
      authProvider: 'local',
    });

    // Clean up pending entry
    pendingRegistrations.delete(trimmedEmail);

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Verify register OTP error:', error);
    return res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { firstName, lastName, email, password, phoneNumber } = req.body;

    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'Email already registered. Please use a different email.' });
    }

    const existingName = await User.findOne({
      firstName: { $regex: new RegExp(`^${firstName.trim()}$`, 'i') },
      lastName: { $regex: new RegExp(`^${lastName.trim()}$`, 'i') },
    });
    if (existingName) {
      return res.status(400).json({
        success: false,
        message: `The name "${firstName} ${lastName}" is already registered. Each full name must be unique.`,
      });
    }

    const user = await User.create({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password,
      phoneNumber,
      authProvider: 'local',
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error during registration',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { email, password, device } = req.body;
    const trimmedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: trimmedEmail }).select('+password');
    if (!user) {
      await logSystemEvent(req, {
        type: 'security',
        action: 'login_failed',
        description: `Failed login for ${trimmedEmail} (no such account)`,
        actor: { email: trimmedEmail },
        device: { deviceName: sanitizeDeviceName(device) },
      });
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      await logSystemEvent(req, {
        type: 'security',
        action: 'login_failed',
        description: `Wrong password for ${trimmedEmail}`,
        actor: { userId: user._id, email: trimmedEmail, role: user.role },
        device: { deviceName: sanitizeDeviceName(device) },
      });
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      await logSystemEvent(req, {
        type: 'security',
        action: 'login_blocked',
        description: `Deactivated account tried to sign in: ${trimmedEmail}`,
        actor: { userId: user._id, name: `${user.firstName} ${user.lastName}`, email: trimmedEmail, role: user.role },
        device: { deviceName: sanitizeDeviceName(device) },
      });
      return res.status(401).json({ success: false, message: 'Account deactivated. Contact support.' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user);

    await logSystemEvent(req, {
      type: 'login',
      action: 'login_success',
      description: `${user.firstName} ${user.lastName} signed in`,
      actor: {
        userId: user._id,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        role: user.role,
      },
      device: { deviceName: sanitizeDeviceName(device) },
    });

    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        medicalProfile: user.medicalProfile,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Server error during login' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists. Please login again.' });
    }

    return res.json({
      success: true,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        profileImage: user.profileImage,
        medicalProfile: user.medicalProfile,
        emergencyContacts: user.emergencyContacts,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────────────────────────────────────
exports.logout = async (req, res) => {
  return res.json({ success: true, message: 'Logged out successfully' });
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/forgot-password
// ─────────────────────────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    // Consistent security response
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a reset link has been sent.',
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // 6-digit verification code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
    user.resetCode = resetCode;
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${process.env.BACKEND_URL}/api/auth/reset-password/${resetToken}`;

    await sendEmail({
      to: user.email,
      subject: 'MediFirst — Password Reset Code',
      html: `
        <div style="margin:0;padding:0;background:#f4f5f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <div style="max-width:480px;margin:0 auto;padding:32px 16px;">

            <!-- Card -->
            <div style="background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.06);">

              <!-- Header -->
              <div style="background:#e74c3c;padding:26px 28px;text-align:center;">
                <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;letter-spacing:-0.3px;">Verify Your Identity</h1>
                <p style="color:rgba(255,255,255,0.85);margin:6px 0 0;font-size:13px;">Password reset verification code</p>
              </div>

              <!-- Body -->
              <div style="padding:28px;">
                <p style="color:#555;margin:0 0 6px;font-size:14px;">Hi <strong style="color:#1a1a2e;">${user.firstName}</strong>,</p>
                <p style="color:#888;margin:0 0 22px;font-size:13px;line-height:1.6;">
                  Use the code below to reset your MediFirst password. Enter it in the app to continue.
                </p>

                <!-- Verification code box -->
                <div style="background:#fdecea;border-radius:14px;padding:24px 20px;text-align:center;">
                  <div style="font-size:34px;font-weight:900;letter-spacing:10px;color:#e74c3c;line-height:1;">${resetCode}</div>
                </div>

                <p style="color:#999;font-size:12px;margin:18px 0 0;text-align:center;">
                  This code expires in <strong style="color:#666;">1 hour</strong>.
                </p>
              </div>

              <!-- Footer -->
              <div style="border-top:1px solid #f0f0f0;padding:16px 28px;text-align:center;">
                <p style="color:#bbb;font-size:11px;margin:0;">
                  Didn't request this? You can safely ignore this email.
                </p>
              </div>
            </div>

            <p style="color:#ccc;font-size:11px;text-align:center;margin:20px 0 0;">MediFirst · First Aid &amp; Emergency App</p>
          </div>
        </div>
      `,
    }).catch((mailErr) => {
      // Log but do NOT fail the request — code is still stored and can be verified.
      console.error('❌ Reset code email failed to send:', mailErr?.message || mailErr);
    });

    return res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a reset code has been sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/auth/reset-password/:token
// ─────────────────────────────────────────────────────────────────────────────
exports.showResetPasswordPage = async (req, res) => {
  const { token } = req.params;

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: Date.now() },
  });

  if (!user) {
    return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>MediFirst — Link Expired</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{font-family:Arial,sans-serif;background:#f5f6f8;display:flex;justify-content:center;align-items:center;min-height:100vh;padding:20px;}
    .card{background:#fff;border-radius:20px;padding:40px 32px;max-width:400px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,0.1);}
    .icon{font-size:60px;margin-bottom:20px;}
    h2{color:#1a1a2e;font-size:22px;margin-bottom:12px;}
    p{color:#888;line-height:1.7;font-size:14px;}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">⏰</div>
    <h2>Link Expired</h2>
    <p>This password reset link has expired or already been used.<br><br>Open the <strong>MediFirst app</strong> and tap <em>Forgot Password</em> to request a new link.</p>
  </div>
</body></html>`);
  }

  return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>MediFirst — Reset Password</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{font-family:Arial,sans-serif;background:#f5f6f8;display:flex;justify-content:center;align-items:center;min-height:100vh;padding:20px;}
    .wrapper{width:100%;max-width:420px;}
    .header{background:#e74c3c;padding:26px 28px;border-radius:16px 16px 0 0;text-align:center;}
    .header h1{color:#fff;font-size:22px;margin-bottom:4px;}
    .header p{color:rgba(255,255,255,0.8);font-size:12px;}
    .card{background:#fff;padding:32px;border-radius:0 0 16px 16px;box-shadow:0 10px 40px rgba(0,0,0,0.1);}
    .card h2{color:#1a1a2e;font-size:20px;margin-bottom:6px;}
    .card .sub{color:#aaa;font-size:13px;margin-bottom:24px;line-height:1.5;}
    label{display:block;font-size:12px;font-weight:700;color:#555;margin-bottom:7px;}
    input{width:100%;padding:14px;border:1.5px solid #ececec;border-radius:10px;font-size:15px;color:#1a1a2e;background:#f8f9fa;outline:none;margin-bottom:14px;}
    input:focus{border-color:#e74c3c;background:#fff;}
    .strength{display:flex;align-items:center;gap:10px;margin:-6px 0 16px;}
    .bar{flex:1;height:4px;border-radius:2px;background:#eee;transition:background 0.3s;}
    .bar-label{font-size:11px;color:#888;font-weight:600;min-width:65px;}
    button{width:100%;padding:15px;background:#e74c3c;color:#fff;border:none;border-radius:10px;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 4px 15px rgba(231,76,60,0.3);transition:opacity 0.2s;margin-top:6px;}
    button:hover{opacity:0.88;}
    button:disabled{opacity:0.5;cursor:not-allowed;}
    .error{background:#fdecea;color:#c0392b;padding:12px 14px;border-radius:10px;font-size:13px;margin-bottom:16px;border-left:4px solid #e74c3c;display:none;}
    .success{display:none;text-align:center;padding:10px 0;}
    .success .s-icon{font-size:60px;margin-bottom:16px;}
    .success h2{color:#27ae60;margin-bottom:10px;}
    .success p{color:#666;font-size:14px;line-height:1.7;}
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>🏥 MediFirst</h1>
      <p>First Aid & Emergency Assistance</p>
    </div>
    <div class="card">
      <div class="success" id="successState">
        <div class="s-icon">✅</div>
        <h2>Password Updated!</h2>
        <p>Your password has been reset successfully.<br><br>Go back to the <strong>MediFirst app</strong> and sign in with your new password.</p>
      </div>
      <div id="formState">
        <h2>Set New Password</h2>
        <p class="sub">Hi <strong>${user.firstName}</strong>, enter and confirm your new password below.</p>
        <div class="error" id="errorBox"></div>
        <label>New Password</label>
        <input type="password" id="password" placeholder="At least 6 characters" oninput="checkStrength()" />
        <div class="strength">
          <div class="bar" id="bar"></div>
          <span class="bar-label" id="barLabel"></span>
        </div>
        <label>Confirm Password</label>
        <input type="password" id="confirmPassword" placeholder="Re-enter new password" />
        <button id="btn" onclick="submitReset()">Reset Password</button>
      </div>
    </div>
  </div>
  <script>
    function checkStrength() {
      const pw = document.getElementById('password').value;
      const bar = document.getElementById('bar');
      const label = document.getElementById('barLabel');
      if (!pw) { bar.style.background='#eee'; label.textContent=''; return; }
      if (pw.length >= 8) { bar.style.background='#27ae60'; label.textContent='✓ Strong'; }
      else if (pw.length >= 6) { bar.style.background='#f39c12'; label.textContent='~ Fair'; }
      else { bar.style.background='#e74c3c'; label.textContent='✗ Too short'; }
    }
    async function submitReset() {
      const password = document.getElementById('password').value;
      const confirm  = document.getElementById('confirmPassword').value;
      const errorBox = document.getElementById('errorBox');
      const btn      = document.getElementById('btn');
      errorBox.style.display = 'none';
      if (!password || password.length < 6) { errorBox.textContent='Password must be at least 6 characters.'; errorBox.style.display='block'; return; }
      if (password !== confirm) { errorBox.textContent='Passwords do not match.'; errorBox.style.display='block'; return; }
      btn.disabled = true;
      btn.textContent = 'Updating...';
      try {
        const res = await fetch('/api/auth/reset-password/${token}', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = await res.json();
        if (data.success) {
          document.getElementById('formState').style.display = 'none';
          document.getElementById('successState').style.display = 'block';
        } else {
          errorBox.textContent = data.message || 'Something went wrong.';
          errorBox.style.display = 'block';
          btn.disabled = false;
          btn.textContent = 'Reset Password';
        }
      } catch (e) {
        errorBox.textContent = 'Network error. Please try again.';
        errorBox.style.display = 'block';
        btn.disabled = false;
        btn.textContent = 'Reset Password';
      }
    }
  </script>
</body></html>`);
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/verify-reset-code
// Verify the 6-digit code sent to the user's email
// ─────────────────────────────────────────────────────────────────────────────
exports.verifyResetCode = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Email and code are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.resetCode || !user.resetPasswordExpires || user.resetPasswordExpires < Date.now()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired code. Please request a new one.' });
    }

    if (user.resetCode !== String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Incorrect code. Please check and try again.' });
    }

    return res.status(200).json({ success: true, message: 'Code verified.' });
  } catch (error) {
    console.error('Verify reset code error:', error);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/reset-password-code
// Set a new password after verifying the code
// ─────────────────────────────────────────────────────────────────────────────
exports.resetPasswordWithCode = async (req, res) => {
  try {
    const { email, code, password } = req.body;
    if (!email || !code || !password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'All fields are required and password must be at least 6 characters.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.resetCode || !user.resetPasswordExpires || user.resetPasswordExpires < Date.now()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired code. Please request a new one.' });
    }

    if (user.resetCode !== String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Incorrect code. Please check and try again.' });
    }

    user.password = password;
    user.resetCode = undefined;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return res.status(200).json({ success: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (error) {
    console.error('Reset password with code error:', error);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/reset-password/:token
// ─────────────────────────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Reset link is invalid or has expired. Please request a new one.',
      });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return res.status(200).json({ success: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// In-memory store for Admin Login OTP codes (email → { code, expires, userId })
// The admin no longer uses this flow; the route is kept only so older builds don't crash.
// ─────────────────────────────────────────────────────────────────────────────
const pendingAdminLogins = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [key, val] of pendingAdminLogins) {
    if (val.expires < now) pendingAdminLogins.delete(key);
  }
}, 10 * 60 * 1000);

// POST /api/auth/verify-admin-login-otp
exports.verifyAdminLoginOtp = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Email and code are required.' });
    }

    const trimmedEmail = email.toLowerCase().trim();
    const pending = pendingAdminLogins.get(trimmedEmail);

    if (!pending || pending.expires < Date.now()) {
      pendingAdminLogins.delete(trimmedEmail);
      return res.status(400).json({ success: false, message: 'Verification code expired. Please login again.' });
    }

    if (pending.code !== String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Incorrect code. Please check and try again.' });
    }

    const user = await User.findById(pending.userId);
    if (!user || !user.isActive) {
      pendingAdminLogins.delete(trimmedEmail);
      return res.status(400).json({ success: false, message: 'Account not found or deactivated.' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    pendingAdminLogins.delete(trimmedEmail);
    const token = generateToken(user);

    return res.json({
      success: true,
      message: 'Admin login verified successfully!',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        medicalProfile: user.medicalProfile,
      },
    });
  } catch (error) {
    console.error('Verify admin OTP error:', error);
    return res.status(500).json({ success: false, message: 'Server error during admin verification.' });
  }
};