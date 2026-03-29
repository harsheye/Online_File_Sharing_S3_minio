import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fileService, authService } from '../services/api';
import '../styles/Dashboard.css';

function Dashboard({ onLogout }) {
  const [files, setFiles] = useState([]);
  const [sharedFiles, setSharedFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('myfiles');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [shareEmail, setShareEmail] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadUserData();
    loadFiles();
  }, []);

  const loadUserData = async () => {
    try {
      const response = await authService.getProfile();
      setUser(response.data);
    } catch (err) {
      console.error('Failed to load user data');
    }
  };

  const loadFiles = async () => {
    setLoading(true);
    setError('');
    try {
      const [myFilesRes, sharedFilesRes] = await Promise.all([
        fileService.listFiles(),
        fileService.getSharedFiles()
      ]);
      setFiles(myFilesRes.data);
      setSharedFiles(sharedFilesRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      await fileService.uploadFile(file);
      setSuccess(`File "${file.name}" uploaded successfully`);
      await loadFiles();
      e.target.value = '';
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (fileId, fileName) => {
    try {
      const response = await fileService.downloadFile(fileId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      setError('Download failed');
    }
  };

  const handleDelete = async (fileId) => {
    if (window.confirm('Are you sure you want to delete this file?')) {
      try {
        await fileService.deleteFile(fileId);
        setSuccess('File deleted successfully');
        await loadFiles();
      } catch (err) {
        setError(err.response?.data?.message || 'Delete failed');
      }
    }
  };

  const handleShare = async (e) => {
    e.preventDefault();
    if (!selectedFile || !shareEmail) return;

    try {
      await fileService.shareFile(selectedFile, shareEmail, 'view');
      setSuccess('File shared successfully');
      setShareModalOpen(false);
      setShareEmail('');
      setSelectedFile(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Share failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    onLogout();
    navigate('/login');
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>File Sharing Dashboard</h1>
          {user && <p>Welcome, {user.username}!</p>}
        </div>
        <button onClick={handleLogout} className="button button-danger">
          Logout
        </button>
      </header>

      <div className="dashboard-content">
        <div className="tabs">
          <button
            className={`tab-button ${tab === 'myfiles' ? 'active' : ''}`}
            onClick={() => setTab('myfiles')}
          >
            My Files
          </button>
          <button
            className={`tab-button ${tab === 'shared' ? 'active' : ''}`}
            onClick={() => setTab('shared')}
          >
            Shared with Me
          </button>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {tab === 'myfiles' && (
          <div className="tab-content">
            <div className="upload-section card">
              <h2>Upload Files</h2>
              <input
                type="file"
                onChange={handleFileUpload}
                disabled={loading}
                className="file-input"
              />
            </div>

            <div className="files-section">
              <h2>My Files ({files.length})</h2>
              {loading ? (
                <p>Loading...</p>
              ) : files.length === 0 ? (
                <p className="no-files">No files uploaded yet. Upload your first file!</p>
              ) : (
                <ul className="file-list">
                  {files.map((file) => (
                    <li key={file.id} className="file-item">
                      <div className="file-info">
                        <div className="file-name">{file.file_name}</div>
                        <div className="file-meta">
                          Size: {formatFileSize(file.file_size)} | Uploaded:{' '}
                          {new Date(file.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="file-actions">
                        <button
                          onClick={() => handleDownload(file.id, file.file_name)}
                          className="button button-primary"
                        >
                          Download
                        </button>
                        <button
                          onClick={() => {
                            setSelectedFile(file.id);
                            setShareModalOpen(true);
                          }}
                          className="button button-primary"
                        >
                          Share
                        </button>
                        <button
                          onClick={() => handleDelete(file.id)}
                          className="button button-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'shared' && (
          <div className="tab-content">
            <div className="files-section">
              <h2>Shared with Me ({sharedFiles.length})</h2>
              {loading ? (
                <p>Loading...</p>
              ) : sharedFiles.length === 0 ? (
                <p className="no-files">No files shared with you yet.</p>
              ) : (
                <ul className="file-list">
                  {sharedFiles.map((file) => (
                    <li key={file.id} className="file-item">
                      <div className="file-info">
                        <div className="file-name">{file.file_name}</div>
                        <div className="file-meta">
                          Shared by: {file.shared_by_user} | Size:{' '}
                          {formatFileSize(file.file_size)} | Date:{' '}
                          {new Date(file.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="file-actions">
                        <button
                          onClick={() => handleDownload(file.id, file.file_name)}
                          className="button button-primary"
                        >
                          Download
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {shareModalOpen && (
        <div className="modal-overlay" onClick={() => setShareModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Share File</h2>
            <form onSubmit={handleShare}>
              <div className="input-group">
                <label htmlFor="shareEmail">Share with (Email)</label>
                <input
                  id="shareEmail"
                  type="email"
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <button type="submit" className="button button-primary">
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareModalOpen(false);
                    setShareEmail('');
                  }}
                  className="button"
                  style={{ background: '#6c757d', color: 'white' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
