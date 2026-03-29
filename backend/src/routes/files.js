const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
  uploadFile,
  listFiles,
  downloadFile,
  deleteFile,
  shareFile,
  getSharedFiles
} = require('../controllers/fileController');
const authenticateToken = require('../middleware/auth');

const storage = multer.memoryStorage();
const upload = multer({ storage: storage, limits: { fileSize: 500 * 1024 * 1024 } }); // 500MB max

// Upload file
router.post('/upload', authenticateToken, upload.single('file'), uploadFile);

// List user's files
router.get('/list', authenticateToken, listFiles);

// Download file
router.get('/download/:fileId', authenticateToken, downloadFile);

// Delete file
router.delete('/:fileId', authenticateToken, deleteFile);

// Share file
router.post('/:fileId/share', authenticateToken, shareFile);

// Get shared files
router.get('/shared/list', authenticateToken, getSharedFiles);

module.exports = router;
