import api from './axios';

export const taskApi = {
    // CRUD
    getAll: (params) => api.get('/tasks', { params }),
    getById: (id, config) => api.get(`/tasks/${id}`, config),
    traceHistory: (params) => api.get('/tasks/trace', { params }),
    create: (data, config) => api.post('/tasks', data, config),
    createTicket: (data, config) => api.post('/tasks/tickets', data, config),
    update: (id, data, config) => api.put(`/tasks/${id}`, data, config),
    updateExecutionDetails: (id, data) => api.patch(`/tasks/${id}/execution-details`, data),
    delete: (id) => api.delete(`/tasks/${id}`),
    archive: (id) => api.patch(`/tasks/${id}/archive`),
    duplicate: (id, options) => api.post(`/tasks/${id}/duplicate`, options),
    getHistory: (id, config) => api.get(`/tasks/${id}/history`, config),
    getWorkQueue: (params) => api.get('/tasks/work-queue', { params }),
    getDeadlineExtensions: (id) => api.get(`/tasks/${id}/deadline-extensions`),
    getDeadlineExtensionQueue: (params) => api.get('/tasks/deadline-extensions', { params }),
    requestDeadlineExtension: (id, data) =>
        api.post(`/tasks/${id}/deadline-extensions`, data, { skipToast: true }),
    decideDeadlineExtension: (requestId, data) => api.patch(`/tasks/deadline-extensions/${requestId}`, data),

    // Actions
    updateStatus: (id, status, reason) =>
        api.patch(`/tasks/${id}/status`, null, { params: { status, ...(reason ? { reason } : {}) } }),
    getAllowedStatuses: (id) => api.get(`/tasks/${id}/allowed-statuses`),
    approve: (id, data) => api.patch(`/tasks/${id}/approve`, data),
    reject: (id, data) => api.patch(`/tasks/${id}/reject`, data),
    returnTask: (id, data) => api.patch(`/tasks/${id}/return`, data),
    returnForExecution: (id, data) => api.patch(`/tasks/${id}/return-execution`, data),
    startReview: (id) => api.patch(`/tasks/${id}/review-start`),
    reviewApprove: (id, data) => api.patch(`/tasks/${id}/review-approve`, data),
    getReviewQueue: () => api.get('/tasks/review-queue'),
    assignReviewer: (id, reviewerId) =>
        api.patch(`/tasks/${id}/reviewer?reviewerId=${reviewerId}`),
    respondToAssignment: (id, data) => api.patch(`/tasks/${id}/assignment-response`, data),
    respondToReviewerAssignment: (id, data) =>
        api.patch(`/tasks/${id}/reviewer-assignment-response`, data),
    handover: (id, data) => api.patch(`/tasks/${id}/handover`, data),
    getTicketRatings: (id) => api.get(`/tickets/${id}/ratings`, { skipToast: true }),
    createTicketRating: (id, data) => api.post(`/tickets/${id}/ratings`, data),
    assign: (id, assigneeId) => api.patch(`/tasks/${id}/assign?assigneeId=${assigneeId}`),

    // Filters
    getMyTasks: (view = 'MINE', days = 3) =>
        api.get('/tasks/my-tasks', { params: { view, days } }),
    watch: (id) => api.put(`/tasks/${id}/watch`, null, { skipToast: true }),
    unwatch: (id) => api.delete(`/tasks/${id}/watch`, { skipToast: true }),
    getOverdue: () => api.get('/tasks/overdue'),
    getUpcoming: (days = 3) => api.get(`/tasks/upcoming?days=${days}`),
    getKanban: (taskType) =>
        api.get('/tasks/kanban', { params: { taskType } }),
};