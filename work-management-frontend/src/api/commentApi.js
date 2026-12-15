import api from './axios';

export const commentApi = {
    getByTask: (taskId, search) => api.get(`/tasks/${taskId}/comments`, {
        skipToast: true,
        params: search ? { search } : undefined,
    }),
    searchMentionableUsers: (taskId, query) => api.get(`/tasks/${taskId}/mentionable-users`, {
        skipToast: true,
        params: { query },
    }),
    create: (taskId, data) => api.post(`/tasks/${taskId}/comments`, data),
    update: (id, data) => api.put(`/comments/${id}`, data),
    delete: (id) => api.delete(`/comments/${id}`),
    pin: (id) => api.patch(`/comments/${id}/pin`),
    unpin: (id) => api.delete(`/comments/${id}/pin`),
};