const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { OAuth2Client } = require('google-auth-library');

const getGoogleClientId = () => (process.env.GOOGLE_CLIENT_ID || '').trim();

// Generate JWT
const generateToken = (id) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return jwt.sign({ id: id.toString() }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// Register User
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  try {
    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    if (user) {
      res.status(201).json({
        _id: user.id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Login User
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const user = await User.findOne({ email });

    if (user && (await bcrypt.compare(password, user.password))) {
      res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const { protect } = require('../middleware/authMiddleware');

// Get current User Profile
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update Profile
router.put('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (req.body.monthlyIncome !== undefined) {
      user.monthlyIncome = Number(req.body.monthlyIncome);
    }
    
    const updatedUser = await user.save();
    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      monthlyIncome: updatedUser.monthlyIncome,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const verifyGoogleUser = async (client, googleClientId, { credential, accessToken }) => {
  if (credential) {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: googleClientId,
    });
    const payload = ticket.getPayload();
    return { email: payload.email, name: payload.name, sub: payload.sub };
  }

  const tokenInfo = await client.getTokenInfo(accessToken);
  if (tokenInfo.aud && tokenInfo.aud !== googleClientId) {
    throw new Error('Token audience mismatch (GOOGLE_CLIENT_ID does not match frontend client ID)');
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userInfoRes.ok) {
    throw new Error('Failed to fetch Google user profile');
  }
  const profile = await userInfoRes.json();
  const email = profile.email || tokenInfo.email;
  const sub = profile.sub || tokenInfo.sub;
  const name = profile.name || (email ? email.split('@')[0] : 'Google User');

  if (!email) {
    throw new Error('Google account email is unavailable');
  }

  return { email, name, sub };
};

// Google Login / Register
router.post('/google', async (req, res) => {
  const { credential, accessToken } = req.body || {};

  if (!credential && !accessToken) {
    return res.status(400).json({ message: 'Google credential or access token is required' });
  }
  const googleClientId = getGoogleClientId();
  if (!googleClientId) {
    return res.status(503).json({ message: 'Google OAuth is not configured on server' });
  }

  try {
    const client = new OAuth2Client(googleClientId);
    const { email, name, sub } = await verifyGoogleUser(client, googleClientId, {
      credential,
      accessToken,
    });

    // Find or create user
    let user = await User.findOne({ email });

    if (!user) {
      // Create user if not exists
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(Math.random().toString(36).slice(-8) + sub, salt);

      user = await User.create({
        name,
        email,
        password: hashedPassword,
      });
    }

    res.json({
      _id: user.id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(400).json({ message: 'Google authentication failed: ' + error.message });
  }
});

module.exports = router;
