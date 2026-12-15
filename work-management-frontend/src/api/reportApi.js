import api from './axios';

export const reportApi = {
    getPerformanceUsers: () => api.get('/reports/users'),
    getWorkloadReport: (params) => api.get('/reports/workload', { params }),
    getTaskReport: (params) => api.get('/reports/tasks', { params }),
    getPerformanceReport: (userId, params) =>
        api.get(`/reports/performance/${userId}`, { params }),
    getSLAReport: (params) => api.get('/reports/sla', { params }),
    getTaskTypeReport: () => api.get('/reports/task-types'),
    getTaskTypeOutcomeReport: () => api.get('/reports/task-types/outcomes'),
    getSupportReport: () => api.get('/reports/support'),
    getTicketIssueAnalysis: (params) => api.get('/reports/ticket-issue-analysis', { params }),
    getDepartmentReport: (params) => api.get('/reports/departments', { params }),
    getTimeSeriesReport: (params) => api.get('/reports/time-series', { params }),
    getProgressAnalysis: (params) => api.get('/reports/progress-analysis', { params }),
    exportCsv: (params) => api.get('/reports/export/csv', {
        params,
        responseType: 'blob',
    }),
    getFormulaDefinitions: () => api.get('/reports/formulas'),
};