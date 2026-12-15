import api from './axios';

export const categoryApi = {
    getAll: (params) => api.get('/categories', { params }),
    getById: (id) => api.get(`/categories/${id}`),
    create: (data) => api.post('/categories', data),
    update: (id, data) => api.put(`/categories/${id}`, data),
    setActive: (id, active) => api.patch(`/categories/${id}/active`, null, { params: { active } }),
    delete: (id) => api.delete(`/categories/${id}`),
};