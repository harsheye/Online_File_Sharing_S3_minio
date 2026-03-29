const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;
const DAILY_TRANSFER_LIMIT_BYTES = 500 * 1024 * 1024;

const isUserCurrentlyBlocked = (user) =>
  Boolean(
    user?.is_blocked &&
    (!user.blocked_until || new Date(user.blocked_until).getTime() > Date.now())
  );

const getClientIp = (req) =>
  req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || req.connection?.remoteAddress || 'unknown';

const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Check if user exists
    const userExists = await pool.query(
      'SELECT * FROM users WHERE email = $1 OR username = $2',
      [email, username]
    );

    if (userExists.rows.length > 0) {
      return res.status(409).json({ message: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const adminCountResult = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM users
       WHERE role = 'admin'`
    );
    const role = Number(adminCountResult.rows[0]?.count || 0) === 0 ? 'admin' : 'user';

    // Insert user
    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash, role, storage_limit_bytes, daily_transfer_limit_bytes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, username, email, role`,
      [username, email, hashedPassword, role, STORAGE_LIMIT_BYTES, DAILY_TRANSFER_LIMIT_BYTES]
    );

    res.status(201).json({
      message: 'User registered successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = result.rows[0];

    if (isUserCurrentlyBlocked(user)) {
      return res.status(403).json({
        message: user.blocked_until
          ? `Your account is blocked until ${new Date(user.blocked_until).toLocaleString()}.`
          : 'Your account has been blocked by an administrator.',
      });
    }

    // Compare password
    const validPassword = await bcrypt.compare(password, user.password_hash);

    if (!validPassword) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getProfile = async (req, res) => {
  try {
    const profileResult = await pool.query(
      `SELECT id, username, email, created_at, role, is_blocked, blocked_until, blocked_reason,
              storage_limit_bytes, daily_transfer_limit_bytes
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (profileResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const storageResult = await pool.query(
      'SELECT COALESCE(SUM(file_size), 0) AS total FROM files WHERE user_id = $1',
      [req.user.id]
    );

    const userUsageResult = await pool.query(
      `SELECT upload_bytes, download_bytes
       FROM user_daily_usage
       WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
      [req.user.id]
    );

    const ipUsageResult = await pool.query(
      `SELECT upload_bytes, download_bytes
       FROM ip_daily_usage
       WHERE ip_address = $1 AND usage_date = CURRENT_DATE`,
      [getClientIp(req)]
    );

    const userUsage = userUsageResult.rows[0] || { upload_bytes: 0, download_bytes: 0 };
    const ipUsage = ipUsageResult.rows[0] || { upload_bytes: 0, download_bytes: 0 };

    res.json({
      ...profileResult.rows[0],
      storage_used_bytes: Number(storageResult.rows[0]?.total || 0),
      is_admin: profileResult.rows[0].role === 'admin',
      storage_limit_bytes: Number(profileResult.rows[0]?.storage_limit_bytes || STORAGE_LIMIT_BYTES),
      daily_upload_bytes: Number(userUsage.upload_bytes || 0),
      daily_download_bytes: Number(userUsage.download_bytes || 0),
      daily_transfer_limit_bytes: Number(profileResult.rows[0]?.daily_transfer_limit_bytes || DAILY_TRANSFER_LIMIT_BYTES),
      ip_daily_upload_bytes: Number(ipUsage.upload_bytes || 0),
      ip_daily_download_bytes: Number(ipUsage.download_bytes || 0),
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
  register,
  login,
  getProfile
};
