import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Layout & Auth
import Layout from './components/common/Layout';
import ProtectedRoute from './components/common/ProtectedRoute';

// Auth Pages
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const ChangePassword = lazy(() => import('./pages/auth/ChangePassword'));

// Dashboard Page
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard'));

// User Pages
const UserList = lazy(() => import('./pages/user/UserList'));
const UserDetail = lazy(() => import('./pages/user/UserDetail'));
const Profile = lazy(() => import('./pages/user/Profile'));

// Category Pages
const CategoryList = lazy(() => import('./pages/category/CategoryList'));

// Task Pages
const TaskList = lazy(() => import('./pages/task/TaskList'));
const TaskKanban = lazy(() => import('./pages/task/TaskKanban'));
const TaskCalendar = lazy(() => import('./pages/task/TaskCalendar'));
const MyTasks = lazy(() => import('./pages/task/MyTasks'));
const TaskDetail = lazy(() => import('./pages/task/TaskDetail'));
const TaskTrace = lazy(() => import('./pages/task/TaskTrace'));
const TaskReviewQueue = lazy(() => import('./pages/task/TaskReviewQueue'));
const TaskApprovalQueue = lazy(() => import('./pages/task/TaskApprovalQueue'));
const DeadlineExtensionQueue = lazy(() => import('./pages/task/DeadlineExtensionQueue'));
const TaskWorkQueue = lazy(() => import('./pages/task/TaskWorkQueue'));

// Notification & Report Pages
const NotificationList = lazy(() => import('./pages/notification/NotificationList'));
const ReportDashboard = lazy(() => import('./pages/report/ReportDashboard'));
const IssueManagement = lazy(() => import('./pages/issue/IssueManagement'));

function App() {
    return (
        <>
            <Toaster
                position="top-right"
                toastOptions={{
                    style: {
                        borderRadius: 10,
                        background: '#fff',
                        color: '#0f172a',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.1)',
                        fontSize: '0.875rem',
                        fontWeight: 500,
                    },
                    success: {
                        iconTheme: { primary: '#10b981', secondary: '#fff' },
                    },
                    error: {
                        iconTheme: { primary: '#ef4444', secondary: '#fff' },
                    },
                }}
            />
            <Suspense fallback={<div role="status">Đang tải trang...</div>}>
                <Routes>
                    {/* Public routes */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    {/* Protected routes wrapped in Layout (Navbar + Sidebar) */}
                    <Route element={<ProtectedRoute />}>
                        <Route element={<Layout />}>
                            {/* Common authenticated routes */}
                            <Route path="/dashboard" element={<Dashboard />} />
                            <Route path="/change-password" element={<ChangePassword />} />
                            <Route path="/profile" element={<Profile />} />
                            <Route path="/notifications" element={<NotificationList />} />
                            <Route path="/issues" element={<IssueManagement />} />

                            {/* Task routes */}
                            <Route element={<ProtectedRoute requiredRoles={[
                                'ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER',
                            ]} />}>
                                <Route path="/tasks" element={<TaskList />} />
                            </Route>
                            <Route path="/tasks/calendar" element={<TaskCalendar />} />
                            <Route element={<ProtectedRoute requiredRoles={['DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER']} />}>
                                <Route path="/tasks/kanban" element={<TaskKanban />} />
                            </Route>
                            {/* REVIEWER không có my-tasks — chỉ có review-queue */}
                            <Route element={<ProtectedRoute requiredRoles={['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER']} />}>
                                <Route path="/tasks/my-tasks" element={<MyTasks />} />
                            </Route>
                            <Route path="/tasks/work-queue" element={<TaskWorkQueue />} />
                            <Route element={<ProtectedRoute requiredRoles={[
                                'ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER',
                            ]} />}>
                                <Route path="/tasks/trace" element={<TaskTrace />} />
                            </Route>
                            <Route element={<ProtectedRoute requiredRoles={['REVIEWER']} />}>
                                <Route path="/tasks/review-queue" element={<TaskReviewQueue />} />
                            </Route>
                            <Route element={<ProtectedRoute requiredRoles={['DIRECTOR']} />}>
                                <Route path="/tasks/approval-queue" element={<TaskApprovalQueue />} />
                            </Route>
                            <Route element={<ProtectedRoute requiredRoles={['DIRECTOR', 'MANAGER']} />}>
                                <Route path="/tasks/deadline-extensions" element={<DeadlineExtensionQueue />} />
                            </Route>
                            <Route
                                path="/tasks/upcoming"
                                element={<Navigate to="/tasks?due=upcoming" replace />}
                            />
                            <Route element={<ProtectedRoute requiredRoles={['DIRECTOR', 'MANAGER']} />}>
                                <Route
                                    path="/tasks/create"
                                    element={<Navigate to="/tasks" state={{ openCreate: true }} replace />}
                                />
                            </Route>
                            <Route path="/tasks/:id" element={<TaskDetail />} />
                            {/* User management is restricted to ADMIN. */}
                            <Route element={<ProtectedRoute requiredRoles={['ADMIN']} />}>
                                <Route path="/users" element={<UserList />} />
                                <Route path="/users/:id" element={<UserDetail />} />
                            </Route>

                            {/* Role: ADMIN, DIRECTOR, MANAGER */}
                            <Route element={<ProtectedRoute requiredRoles={['ADMIN', 'DIRECTOR', 'MANAGER']} />}>
                                <Route path="/categories" element={<CategoryList />} />
                            </Route>

                            {/* Reports are available to ADMIN, DIRECTOR, MANAGER, and scoped personal view for STAFF/REVIEWER. */}
                            <Route
                                element={
                                    <ProtectedRoute
                                        requiredRoles={['ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'REVIEWER']}
                                    />
                                }
                            >
                                <Route path="/reports" element={<ReportDashboard />} />
                            </Route>
                        </Route>
                    </Route>

                    {/* Redirect fallbacks */}
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </Suspense>
        </>
    );
}

export default App;