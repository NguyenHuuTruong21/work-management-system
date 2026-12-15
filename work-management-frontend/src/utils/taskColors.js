const STORAGE_KEY = 'work-management-task-colors';

export const loadTaskColors = () => {
    const savedColors = window.localStorage.getItem(STORAGE_KEY);
    if (!savedColors) return {};

    try {
        const colors = JSON.parse(savedColors);
        return colors && typeof colors === 'object' && !Array.isArray(colors) ? colors : {};
    } catch (error) {
        console.warn('Không thể đọc màu công việc đã lưu', error);
        return {};
    }
};

export const saveTaskColor = (taskId, color) => {
    const colors = loadTaskColors();
    if (color) {
        colors[taskId] = color;
    } else {
        delete colors[taskId];
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
    return colors;
};
