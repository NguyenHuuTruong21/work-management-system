import api from './axios';

export const dashboardApi = {
    getOverview: () => api.get('/dashboard/overview'),
    getTasksByStatus: () => api.get('/dashboard/tasks-by-status'),
    getTasksByPriority: () => api.get('/dashboard/tasks-by-priority'),
    getMonthlyStats: (year) => api.get(`/dashboard/monthly-stats?year=${year}`),
    getStructure: (params) => api.get('/dashboard/structure', { params }),
    getTopPerformers: (limit = 5) => api.get(`/dashboard/top-performers?limit=${limit}`),
};