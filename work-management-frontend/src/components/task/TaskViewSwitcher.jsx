import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { CalendarMonth, ViewKanban, ViewList } from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';

const VIEWS = [
    { path: '/tasks', label: 'Bảng', icon: <ViewList /> },
    { path: '/tasks/kanban', label: 'Kanban', icon: <ViewKanban />, boardOnly: true },
    { path: '/tasks/calendar', label: 'Lịch', icon: <CalendarMonth /> },
];

const TaskViewSwitcher = ({ canBoard = true }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const currentView = location.pathname === '/tasks/calendar'
        ? '/tasks/calendar'
        : location.pathname === '/tasks/kanban'
            ? '/tasks/kanban'
            : '/tasks';

    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            value={currentView}
            onChange={(_, path) => path && navigate(path)}
            aria-label="Chế độ xem công việc"
            sx={{
                bgcolor: '#eef2f7',
                p: 0.4,
                borderRadius: 2,
                '& .MuiToggleButtonGroup-grouped': {
                    border: 0,
                    borderRadius: '7px !important',
                    px: 1.25,
                    py: 0.6,
                    color: '#64748b',
                    textTransform: 'none',
                    fontWeight: 600,
                    '&.Mui-selected': {
                        bgcolor: '#fff',
                        color: '#059669',
                        boxShadow: '0 1px 3px rgba(15,23,42,0.12)',
                    },
                },
            }}
        >
            {VIEWS.filter((view) => !view.boardOnly || canBoard).map((view) => (
                <ToggleButton key={view.path} value={view.path}>
                    {view.icon}
                    <span style={{ marginLeft: 6 }}>{view.label}</span>
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
};

export default TaskViewSwitcher;
