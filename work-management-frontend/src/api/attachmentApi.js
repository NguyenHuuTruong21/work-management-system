import api from './axios';

export const attachmentApi = {
    getByTask: (taskId) => api.get(`/tasks/${taskId}/attachments`, { skipToast: true }),
    getCommentImages: (taskId) => api.get(`/tasks/${taskId}/comment-images`, { skipToast: true }),
    upload: (taskId, file, attachmentType = 'OTHER', note, outputVersion, commentId) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('attachmentType', attachmentType);
        if (note?.trim()) formData.append('note', note.trim());
        if (outputVersion?.trim()) formData.append('outputVersion', outputVersion.trim());
        if (commentId) formData.append('commentId', String(commentId));
        return api.post(`/tasks/${taskId}/attachments`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    delete: (id) => api.delete(`/attachments/${id}`),
};