const ACTION_ONLY_STATUSES = new Set([
    'IN_REVIEW',
    'PENDING_APPROVAL',
    'PENDING_REVIEW',
    'REVIEW',
]);

const ACTION_ONLY_TARGETS = new Set([
    'APPROVED',
    'IN_REVIEW',
    'PENDING_APPROVAL',
    'PENDING_REVIEW',
    'REJECTED',
    'RETURNED',
    'REVISION_REQUIRED',
]);

export const getAllowedNextStatusesForRole = (task, role) => {
    if (!task) return [];
    if (role === 'REVIEWER' && task.taskType !== 'SUPPORT' && task.status === 'PENDING_REVIEW') {
        return [];
    }
    if (role === 'REVIEWER' && task.taskType === 'SUPPORT' && task.status === 'IN_PROGRESS') {
        return ['REVIEW'];
    }
    if (!task || ACTION_ONLY_STATUSES.has(task.status)) return [];

    const allowedStatuses = task.allowedNextStatuses || [];
    if (role === 'MANAGER' && task.taskType === 'NORMAL') {
        if (task.status === 'TODO') {
            return allowedStatuses.filter((status) =>
                ['CONFIRMED', 'CANCELLED', 'ON_HOLD'].includes(status)
            );
        }
        if (task.status === 'CONFIRMED') {
            return allowedStatuses.filter((status) => ['CANCELLED', 'ON_HOLD'].includes(status));
        }
        return [];
    }

    if (task.taskType === 'SUPPORT') {
        if (role === 'MANAGER') {
            return task.status === 'RESOLVED' ? ['CLOSED'] : [];
        }
        if (role === 'REVIEWER') {
            return task.status === 'IN_PROGRESS' ? ['REVIEW'] : [];
        }
        if (role === 'STAFF') {
            if (task.status === 'OPEN') return ['IN_PROGRESS'];
            if (task.status === 'IN_PROGRESS') {
                return allowedStatuses.filter((status) => ['RESOLVED', 'REVIEW', 'ON_HOLD'].includes(status));
            }
            if (task.status === 'RETURNED') {
                return allowedStatuses.filter((status) =>
                    ['IN_PROGRESS', 'DOING', 'REVIEW', 'ON_HOLD'].includes(status)
                );
            }
            if (task.status === 'REVISION_REQUIRED') {
                return allowedStatuses.filter((status) => ['IN_PROGRESS', 'DOING', 'ON_HOLD'].includes(status));
            }
        }
    }

    if (role === 'STAFF' && task.taskType === 'NORMAL') {
        if (task.status === 'DOING') {
            return allowedStatuses.filter((status) => status === 'PENDING_REVIEW');
        }
        if (task.status === 'REVISION_REQUIRED') {
            return allowedStatuses.filter((status) => status === 'DOING');
        }
    }

    return allowedStatuses.filter((status) => !ACTION_ONLY_TARGETS.has(status));
};

export const findTaskByDraggableId = (board, draggableId) =>
    Object.values(board)
        .flat()
        .find((task) => String(task.id) === String(draggableId)) || null;
