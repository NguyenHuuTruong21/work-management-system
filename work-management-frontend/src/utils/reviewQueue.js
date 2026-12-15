import dayjs from 'dayjs';

const PRIORITY_RANK = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
const SLA_RANK = { OVERDUE: 3, WARNING: 2, ON_TIME: 1 };

export const EMPTY_QUEUE_FILTERS = {
    keyword: '',
    taskType: '',
    priority: '',
    department: '',
    status: '',
    slaStatus: '',
    sentDate: '',
};

export const getQueueFilterOptions = (tasks) => {
    const unique = (values) => [...new Set(values.filter(Boolean))];
    return {
        taskTypes: unique(tasks.map((task) => task.taskType)),
        priorities: unique(tasks.map((task) => task.priority)),
        departments: unique(tasks.map((task) => task.department)),
        statuses: unique(tasks.map((task) => task.status)),
        slaStatuses: unique(tasks.map((task) => task.slaStatus)),
    };
};

const getAttentionScore = (task) => {
    const sla = SLA_RANK[task.slaStatus] || 0;
    const priority = PRIORITY_RANK[task.priority] || 0;
    return sla * 10 + priority;
};

export const filterAndSortQueueTasks = (tasks, filters, sort) => {
    const keyword = (filters.keyword || '').trim().toLowerCase();
    const filtered = tasks.filter((task) => {
        if (keyword) {
            const haystack = `${task.code || ''} ${task.title || ''} ${task.referenceCode || ''} ${task.assigneeName || ''}`.toLowerCase();
            if (!haystack.includes(keyword)) return false;
        }
        if (filters.taskType && task.taskType !== filters.taskType) return false;
        if (filters.priority && task.priority !== filters.priority) return false;
        if (filters.department && task.department !== filters.department) return false;
        if (filters.status && task.status !== filters.status) return false;
        if (filters.slaStatus && task.slaStatus !== filters.slaStatus) return false;
        if (filters.sentDate) {
            const sentDay = task.handoverAt ? dayjs(task.handoverAt).format('YYYY-MM-DD') : '';
            if (sentDay !== filters.sentDate) return false;
        }
        return true;
    });

    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
        if (sort.field === 'attention') {
            const diff = (getAttentionScore(a) - getAttentionScore(b)) * direction;
            if (diff !== 0) return diff;
            return (new Date(a.dueDate || 0) - new Date(b.dueDate || 0));
        }
        if (sort.field === 'priority') {
            return ((PRIORITY_RANK[a.priority] || 0) - (PRIORITY_RANK[b.priority] || 0)) * direction;
        }
        if (sort.field === 'slaStatus') {
            return ((SLA_RANK[a.slaStatus] || 0) - (SLA_RANK[b.slaStatus] || 0)) * direction;
        }
        if (sort.field === 'dueDate' || sort.field === 'handoverAt') {
            const aTime = a[sort.field] ? new Date(a[sort.field]).getTime() : 0;
            const bTime = b[sort.field] ? new Date(b[sort.field]).getTime() : 0;
            return (aTime - bTime) * direction;
        }
        return String(a[sort.field] || '').localeCompare(String(b[sort.field] || ''), 'vi') * direction;
    });
};
