import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000/api';

const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };
};

export const authService = {
  register: (username, email, password) =>
    axios.post(`${API_URL}/auth/register`, { username, email, password }),
  login: (email, password) =>
    axios.post(`${API_URL}/auth/login`, { email, password }),
  getProfile: () =>
    axios.get(`${API_URL}/auth/profile`, getAuthHeader())
};

export const fileService = {
  uploadFile: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return axios.post(`${API_URL}/files/upload`, formData, {
      ...getAuthHeader(),
      headers: {
        ...getAuthHeader().headers,
        'Content-Type': 'multipart/form-data'
      }
    });
  },
  listFiles: () =>
    axios.get(`${API_URL}/files/list`, getAuthHeader()),
  downloadFile: (fileId) =>
    axios.get(`${API_URL}/files/download/${fileId}`, {
      ...getAuthHeader(),
      responseType: 'blob'
    }),
  deleteFile: (fileId) =>
    axios.delete(`${API_URL}/files/${fileId}`, getAuthHeader()),
  shareFile: (fileId, email, accessLevel) =>
    axios.post(`${API_URL}/files/${fileId}/share`, { email, accessLevel }, getAuthHeader()),
  getSharedFiles: () =>
    axios.get(`${API_URL}/files/shared/list`, getAuthHeader())
};
