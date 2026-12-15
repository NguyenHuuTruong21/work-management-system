import test from 'node:test';
import assert from 'node:assert/strict';
import { filterAndSortQueueTasks, getQueueFilterOptions, EMPTY_QUEUE_FILTERS } from './reviewQueue.js';

const SAMPLE_TASKS = [
    {
        id: 1,
        code: 'TASK-001',
        title: 'Kiểm tra công văn 123',
        referenceCode: 'CV-123/QNU',
        assigneeName: 'Nguyễn Văn A',
        taskType: 'DOCUMENT_PROCESSING',
        priority: 'HIGH',
        department: 'Tổ Hành chính - Văn thư',
        status: 'PENDING_REVIEW',
        slaStatus: 'WARNING',
        dueDate: '2026-12-16T10:00:00',
        handoverAt: '2026-12-14T08:00:00',
    },
    {
        id: 2,
        code: 'TASK-002',
        title: 'Sửa lỗi đăng nhập LMS',
        referenceCode: 'TK-99',
        assigneeName: 'Trần Thị B',
        taskType: 'SUPPORT',
        priority: 'URGENT',
        department: 'Tổ Kỹ thuật - Hệ thống số',
        status: 'IN_REVIEW',
        slaStatus: 'OVERDUE',
        dueDate: '2026-12-13T10:00:00',
        handoverAt: '2026-12-13T09:00:00',
    },
];

test('extracts distinct filter options from queue tasks', () => {
    const options = getQueueFilterOptions(SAMPLE_TASKS);
    assert.deepEqual(options.taskTypes, ['DOCUMENT_PROCESSING', 'SUPPORT']);
    assert.deepEqual(options.departments, ['Tổ Hành chính - Văn thư', 'Tổ Kỹ thuật - Hệ thống số']);
    assert.deepEqual(options.slaStatuses, ['WARNING', 'OVERDUE']);
});

test('filters by keyword including referenceCode and sorts by attention descending', () => {
    const allSorted = filterAndSortQueueTasks(SAMPLE_TASKS, EMPTY_QUEUE_FILTERS, {
        field: 'attention',
        direction: 'desc',
    });
    assert.equal(allSorted[0].id, 2);

    const byReference = filterAndSortQueueTasks(
        SAMPLE_TASKS,
        { ...EMPTY_QUEUE_FILTERS, keyword: 'CV-123' },
        { field: 'attention', direction: 'desc' },
    );
    assert.equal(byReference.length, 1);
    assert.equal(byReference[0].id, 1);
});
