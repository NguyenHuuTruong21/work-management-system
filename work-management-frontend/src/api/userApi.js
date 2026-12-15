import api from './axios';

export const userApi = {
    // CRUD
    getAll: (params) => api.get('/users', { params }),
    getById: (id) => api.get(`/users/${id}`),
    create: (data) => api.post('/users', data),
    update: (id, data) => api.put(`/users/${id}`, data),
    delete: (id) => api.delete(`/users/${id}`),

    // Lookup
    lookup: (role) => api.get('/users/lookup', { params: { role } }),

    // Profile & Avatar
    getProfile: () => api.get('/users/profile'),
    updateProfile: (data) => api.put('/users/profile', data),
    uploadAvatar: (file) => {
        const formData = new FormData();
        formData.append('file', file);
        return api.post('/users/profile/avatar', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    uploadUserAvatar: (id, file) => {
        const formData = new FormData();
        formData.append('file', file);
        return api.post(`/users/${id}/avatar`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    // Actions
    lock: (id) => api.patch(`/users/${id}/lock`),
    unlock: (id) => api.patch(`/users/${id}/unlock`),
    activate: (id) => api.patch(`/users/${id}/activate`),
    deactivate: (id) => api.patch(`/users/${id}/deactivate`),
};