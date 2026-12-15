import api from './axios';

export const departmentApi = {
    getAll: (params) => api.get('/departments', { params }),
    getById: (id) => api.get(`/departments/${id}`),
    create: (data) => api.post('/departments', data),
    update: (id, data) => api.put(`/departments/${id}`, data),
    setActive: (id, active) => api.patch(`/departments/${id}/active`, null, { params: { active } }),
    delete: (id) => api.delete(`/departments/${id}`),
};
