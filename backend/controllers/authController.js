// backend/controllers/authController.js
import bcrypt from 'bcryptjs';
import { signToken } from '../utils/jwt.js';
import {
  createUser,
  deleteUserById,
  findUserByEmail,
  findUserByEmailWithPassword,
  getUserPasswordById,
  listUsers,
  updateUserPassword,
  updateUserProfile,
} from '../models/userModel.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ------- REGISTER -------
export async function register(req, res) {
  let stage = 'input validation';
  try {
    const { name, email, password } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'name, email and password are required' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ success: false, message: 'Invalid email format' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    stage = 'database lookup';
    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    stage = 'password hashing';
    const passwordHash = await bcrypt.hash(password, 10);
    stage = 'account insert';
    const user = await createUser(name, normalizedEmail, passwordHash, 'user');
    if (!user) throw new Error('User creation returned no account');
    stage = 'token creation';
    const token = signToken({ id: user.id, role: user.role });

    res.status(201).json({ success: true, message: 'Registered successfully', user, token });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ success: false, message: 'Email already registered' });
    console.error('register error:', stage, err.code || err.name || 'AUTH_FAILURE');
    res.status(500).json({ success: false, message: 'Registration failed' });
  }
}

// ------- LOGIN -------
export async function login(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'email and password are required' });
    }

    const user = await findUserByEmailWithPassword(email);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = signToken({ id: user.id, role: user.role });

    res.json({ success: true, message: 'Login successful', user: safeUser, token });
  } catch (err) {
    console.error('login error:', err.message);
    res.status(500).json({ success: false, message: 'Login failed' });
  }
}

// ------- ME -------
export async function me(req, res) {
  res.json({ success: true, user: req.user });
}

export async function updateMe(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!name || name.length > 120 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ success: false, message: 'A valid name and email are required' });
  }
  try {
    const user = await updateUserProfile(req.user.id, name, email);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    return res.json({ success: true, message: 'Profile updated successfully', user });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ success: false, message: 'Email already registered' });
    console.error('updateMe error:', err.code || 'PROFILE_UPDATE_FAILED');
    return res.status(500).json({ success: false, message: 'Profile update failed' });
  }
}

// ------- LOGOUT -------
export async function logout(req, res) {
  res.json({ success: true, message: 'Logged out successfully' });
}

// ------- REFRESH TOKEN -------
export async function refreshToken(req, res) {
  const token = signToken({ id: req.user.id, role: req.user.role });
  res.json({ success: true, token });
}

// ------- CHANGE PASSWORD -------
export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'currentPassword and newPassword are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }

    const storedPassword = await getUserPasswordById(req.user.id);
    if (!storedPassword) return res.status(404).json({ success: false, message: 'User not found' });

    const ok = await bcrypt.compare(currentPassword, storedPassword);
    if (!ok) return res.status(403).json({ success: false, message: 'Current password is incorrect' });

    const hash = await bcrypt.hash(newPassword, 10);
    await updateUserPassword(req.user.id, hash);

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    console.error('changePassword error:', err.message);
    res.status(500).json({ success: false, message: 'Change password failed' });
  }
}

// ------- ADMIN: GET ALL USERS -------
export async function getAllUsers(req, res) {
  try {
    const users = await listUsers();
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    console.error('getAllUsers error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
}

// ------- ADMIN: DELETE USER -------
export async function deleteUser(req, res) {
  try {
    const deletedUser = await deleteUserById(req.params.id);
    if (!deletedUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, message: 'User deleted' });
  } catch (err) {
    console.error('deleteUser error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete user' });
  }
}
