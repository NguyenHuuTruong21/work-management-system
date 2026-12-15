import api from './axios';

export const issueApi = {
    getAll: () => api.get('/issues'),
    getByTask: (taskId) => api.get(`/issues/task/${taskId}`),
    getStatistics: () => api.get('/issues/statistics'),
    create: (data) => api.post('/issues', data),
    update: (id, data) => api.put(`/issues/${id}`, data),
};
