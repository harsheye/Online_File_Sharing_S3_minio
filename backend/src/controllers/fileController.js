const pool = require('../config/database');
const minioClient = require('../config/minio');

// Ensure bucket exists
const BUCKET_NAME = 'file-sharing';

const ensureBucket = async () => {
  try {
    const exists = await minioClient.bucketExists(BUCKET_NAME);
    if (!exists) {
      await minioClient.makeBucket(BUCKET_NAME, 'us-east-1');
      console.log(`Bucket '${BUCKET_NAME}' created successfully`);
    }
  } catch (error) {
    console.error('Error ensuring bucket:', error);
  }
};

ensureBucket();

const uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { originalname, mimetype, size, buffer } = req.file;
    const userId = req.user.id;
    const minioKey = `${userId}/${Date.now()}-${originalname}`;

    // Upload to MinIO
    await minioClient.putObject(BUCKET_NAME, minioKey, buffer, size, {
      'Content-Type': mimetype
    });

    // Store metadata in database
    const result = await pool.query(
      'INSERT INTO files (user_id, file_name, minio_key, file_size, mime_type) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [userId, originalname, minioKey, size, mimetype]
    );

    res.status(201).json({
      message: 'File uploaded successfully',
      file: result.rows[0]
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const listFiles = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      'SELECT * FROM files WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('List files error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const downloadFile = async (req, res) => {
  try {
    const { fileId } = req.params;
    const userId = req.user.id;

    // Check file ownership or sharing permissions
    const result = await pool.query(
      `SELECT f.*, 
              (f.user_id = $1) as owned,
              (SELECT COUNT(*) > 0 FROM shared_files WHERE file_id = f.id AND shared_with_user_id = $1) as shared
       FROM files f WHERE f.id = $2`,
      [userId, fileId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'File not found' });
    }

    const file = result.rows[0];

    if (!file.owned && !file.shared && !file.is_public) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Stream file from MinIO
    const dataStream = await minioClient.getObject(BUCKET_NAME, file.minio_key);

    res.setHeader('Content-Type', file.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${file.file_name}"`);

    dataStream.pipe(res);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const deleteFile = async (req, res) => {
  try {
    const { fileId } = req.params;
    const userId = req.user.id;

    // Check file ownership
    const result = await pool.query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2',
      [fileId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'File not found' });
    }

    const file = result.rows[0];

    // Delete from MinIO
    await minioClient.removeObject(BUCKET_NAME, file.minio_key);

    // Delete from database
    await pool.query('DELETE FROM files WHERE id = $1', [fileId]);

    res.json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const shareFile = async (req, res) => {
  try {
    const { fileId } = req.params;
    const { email, accessLevel = 'view' } = req.body;
    const userId = req.user.id;

    // Check file ownership
    const fileResult = await pool.query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2',
      [fileId, userId]
    );

    if (fileResult.rows.length === 0) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Find user to share with
    const userResult = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const sharedWithUserId = userResult.rows[0].id;

    // Create share record
    const result = await pool.query(
      'INSERT INTO shared_files (file_id, shared_with_user_id, access_level) VALUES ($1, $2, $3) RETURNING *',
      [fileId, sharedWithUserId, accessLevel]
    );

    res.json({
      message: 'File shared successfully',
      share: result.rows[0]
    });
  } catch (error) {
    console.error('Share error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getSharedFiles = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT f.*, u.username as shared_by_user 
       FROM files f
       JOIN shared_files sf ON f.id = sf.file_id
       JOIN users u ON f.user_id = u.id
       WHERE sf.shared_with_user_id = $1
       ORDER BY f.created_at DESC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Get shared files error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
  uploadFile,
  listFiles,
  downloadFile,
  deleteFile,
  shareFile,
  getSharedFiles
};
