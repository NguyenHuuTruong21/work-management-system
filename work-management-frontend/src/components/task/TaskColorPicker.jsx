import { useState } from 'react';
import { Box, IconButton, Popover, Tooltip } from '@mui/material';
import { Circle, Palette } from '@mui/icons-material';

export const TASK_COLORS = [
    { value: '#f43f5e', label: 'Đỏ' },
    { value: '#f59e0b', label: 'Cam' },
    { value: '#eab308', label: 'Vàng' },
    { value: '#10b981', label: 'Xanh lá' },
    { value: '#06b6d4', label: 'Xanh ngọc' },
    { value: '#3b82f6', label: 'Xanh dương' },
    { value: '#8b5cf6', label: 'Tím' },
    { value: '#64748b', label: 'Xám' },
];

const TaskColorPicker = ({ color, onChange }) => {
    const [anchorEl, setAnchorEl] = useState(null);

    const openPicker = (event) => {
        event.stopPropagation();
        setAnchorEl(event.currentTarget);
    };

    return (
        <>
            <Tooltip title="Chọn màu công việc">
                <IconButton
                    size="small"
                    aria-label="Chọn màu công việc"
                    onClick={openPicker}
                    onMouseDown={(event) => event.stopPropagation()}
                    onTouchStart={(event) => event.stopPropagation()}
                    sx={{ p: 0.4 }}
                >
                    {color
                        ? <Circle sx={{ fontSize: 17, color }} />
                        : <Palette sx={{ fontSize: 17, color: '#94a3b8' }} />}
                </IconButton>
            </Tooltip>
            <Popover
                open={Boolean(anchorEl)}
                anchorEl={anchorEl}
                onClose={() => setAnchorEl(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                onClick={(event) => event.stopPropagation()}
            >
                <Box sx={{ display: 'flex', gap: 0.5, p: 1 }}>
                    {TASK_COLORS.map((item) => (
                        <Tooltip key={item.value} title={item.label}>
                            <IconButton
                                size="small"
                                aria-label={`Chọn màu ${item.label}`}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onChange(item.value);
                                    setAnchorEl(null);
                                }}
                            >
                                <Circle sx={{ fontSize: 20, color: item.value }} />
                            </IconButton>
                        </Tooltip>
                    ))}
                </Box>
            </Popover>
        </>
    );
};

export default TaskColorPicker;
