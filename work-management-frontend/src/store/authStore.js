import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '../api/authApi';
import toast from 'react-hot-toast';

const useAuthStore = create(
    persist(
        (set, get) => ({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,

            login: async (credentials) => {
                set({ isLoading: true });
                try {
                    const res = await authApi.login(credentials);
                    const { token, user } = res.data.data;
                    localStorage.setItem('token', token);
                    localStorage.setItem('user', JSON.stringify(user));
                    set({ token, user, isAuthenticated: true, isLoading: false });
                    toast.success('Đăng nhập thành công');
                    return { success: true };
                } catch (error) {
                    set({ isLoading: false });
                    return {
                        success: false,
                        error: error.response?.data?.message || 'Đăng nhập thất bại',
                    };
                }
            },

            register: async (data) => {
                set({ isLoading: true });
                try {
                    await authApi.register(data);
                    set({ isLoading: false });
                    toast.success('Đăng ký thành công');
                    return { success: true };
                } catch (error) {
                    set({ isLoading: false });
                    return {
                        success: false,
                        error: error.response?.data?.message || 'Đăng ký thất bại',
                    };
                }
            },

            logout: () => {
                authApi.logout();
                set({ user: null, token: null, isAuthenticated: false });
                toast.success('Đã đăng xuất');
            },

            updateUser: (updatedData) => {
                const current = get().user || {};
                const newUser = { ...current, ...updatedData };
                localStorage.setItem('user', JSON.stringify(newUser));
                set({ user: newUser });
            },

            hasRole: (roles) => {
                const { user } = get();
                if (!user) return false;
                if (Array.isArray(roles)) return roles.includes(user.role);
                return user.role === roles;
            },

            isAdmin: () => get().user?.role === 'ADMIN',
            isManager: () => get().user?.role === 'MANAGER',
            isStaff: () => get().user?.role === 'STAFF',
        }),
        {
            name: 'auth-storage',
            partialize: (state) => ({
                user: state.user,
                token: state.token,
                isAuthenticated: state.isAuthenticated,
            }),
        }
    )
);

export default useAuthStore;
