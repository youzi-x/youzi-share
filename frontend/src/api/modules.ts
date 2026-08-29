import { api } from './index';

// Auth
export const authApi = {
  login: (data: { username: string; password: string }) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  changePassword: (data: { oldPassword: string; newPassword: string }) => api.post('/auth/change-password', data)
};

// Folders
export const folderApi = {
  createFolder: (name: string, parentId?: string | null) =>
    api.post('/folders', { name, parentId }),
  getFolderContents: (params: { folderId?: string | null; keyword?: string }) =>
    api.get('/folders/contents', { params }),
  getFoldersTree: () => api.get('/folders/tree'),
  renameFolder: (id: string, name: string) =>
    api.put(`/folders/${id}`, { name }),
  deleteFolder: (id: string) => api.delete(`/folders/${id}`),
  moveFiles: (fileIds: string[], targetFolderId: string | null) =>
    api.post('/folders/move-files', { fileIds, targetFolderId })
};

// Files
export const fileApi = {
  listFiles: (params: { page?: number; pageSize?: number; keyword?: string; extension?: string; sha256?: string }) =>
    api.get('/files', { params }),
  deleteFile: (id: string) => api.delete(`/files/${id}`)
};

// Uploads
export const uploadApi = {
  getUploadedChunks: (uploadId: string) => api.get(`/upload/chunks/${uploadId}`),
  uploadChunk: (formData: FormData, onProgress?: (pct: number) => void) =>
    api.post('/upload/chunk', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      }
    }),
  mergeChunks: (data: { uploadId: string; fileName: string; totalChunks: number; totalSize: number; expectedSha256?: string; folderId?: string | null }) =>
    api.post('/upload/merge', data),
  directUpload: (formData: FormData, onProgress?: (pct: number) => void) =>
    api.post('/upload/direct', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      }
    })
};

// Shares
export const shareApi = {
  getPublicShare: (shareCode: string, currentFolderId?: string) =>
    api.get(`/share/${shareCode}`, { params: { currentFolderId } }),
  verifyPassword: (shareCode: string, password: string) =>
    api.post(`/share/${shareCode}/verify`, { password }),
  getDownloadUrl: (shareCode: string, password?: string, fileId?: string) => {
    let url = `/api/share/${shareCode}/download`;
    const params = new URLSearchParams();
    if (password) params.append('pwd', password);
    if (fileId) params.append('fileId', fileId);
    const qs = params.toString();
    return qs ? `${url}?${qs}` : url;
  },
  createShare: (data: { fileId?: string; folderId?: string; expireDays?: number; customExpireAt?: string; password?: string; maxDownloads?: number }) =>
    api.post('/share/create', data),
  listShares: (params: { page?: number; pageSize?: number; keyword?: string }) =>
    api.get('/share/admin/list', { params }),
  updateShare: (id: string, data: any) => api.put(`/share/admin/${id}`, data),
  deleteShare: (id: string) => api.delete(`/share/admin/${id}`)
};

// Stats
export const statsApi = {
  getDashboard: () => api.get('/stats/dashboard'),
  getLogs: (params: { page?: number; pageSize?: number; keyword?: string }) =>
    api.get('/stats/logs', { params })
};

// Settings
export const settingsApi = {
  getPublic: () => api.get('/settings/public'),
  getAdminSettings: () => api.get('/settings/admin'),
  updateAdminSettings: (data: any) => api.put('/settings/admin', data)
};
