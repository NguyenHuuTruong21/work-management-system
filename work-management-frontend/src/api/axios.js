import axios from 'axios';
import toast from 'react-hot-toast';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
    headers: { 'Content-Type': 'application/json' },
    timeout: 30000,
});

// Request interceptor
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.config?.skipToast) {
            return Promise.reject(error);
        }

        const status = error.response?.status;
        const serverMessage = error.response?.data?.message;

        if (status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
                toast.error('Phiên đăng nhập đã hết hạn', { id: 'auth-expired' });
            }
        } else if (status === 403) {
            toast.error(serverMessage || 'Bạn không có quyền truy cập', { id: 'forbidden-toast' });
        } else if (serverMessage) {
            toast.error(serverMessage, { id: `err-${serverMessage.slice(0, 20)}` });
        } else if (status === 404) {
            toast.error('Không tìm thấy dữ liệu', { id: 'not-found-toast' });
        } else if (status === 500) {
            toast.error('Lỗi hệ thống, vui lòng thử lại', { id: 'server-error-toast' });
        } else if (error.code === 'ECONNABORTED') {
            toast.error('Request timeout', { id: 'timeout-toast' });
        } else if (!error.response) {
            toast.error('Không thể kết nối server', { id: 'network-toast' });
        }

        return Promise.reject(error);
    }
);

export default api;