import assert from 'node:assert/strict';
import test from 'node:test';
import {
    getAllowedNextStatusesForRole,
    findTaskByDraggableId,
} from './taskWorkflow.js';

test('requires dedicated review actions instead of drag-and-drop status changes', () => {
    for (const status of ['PENDING_REVIEW', 'IN_REVIEW', 'REVIEW', 'PENDING_APPROVAL']) {
        assert.deepEqual(
            getAllowedNextStatusesForRole({
                taskType: 'NORMAL',
                status,
                allowedNextStatuses: ['IN_REVIEW', 'DONE', 'RETURNED'],
            }, 'DIRECTOR'),
            [],
        );
    }
});

test('keeps only manager transitions permitted by the backend', () => {
    assert.deepEqual(
        getAllowedNextStatusesForRole({
            taskType: 'NORMAL',
            status: 'TODO',
            allowedNextStatuses: ['CONFIRMED', 'DOING', 'CANCELLED', 'ON_HOLD'],
        }, 'MANAGER'),
        ['CONFIRMED', 'CANCELLED', 'ON_HOLD'],
    );
});

test('allows staff and assigned reviewers to use their supported ticket transitions', () => {
    const ticket = {
        taskType: 'SUPPORT',
        status: 'IN_PROGRESS',
        allowedNextStatuses: ['RESOLVED', 'REVIEW', 'ON_HOLD'],
    };

    assert.deepEqual(getAllowedNextStatusesForRole(ticket, 'STAFF'), ['RESOLVED', 'REVIEW', 'ON_HOLD']);
    assert.deepEqual(getAllowedNextStatusesForRole(ticket, 'REVIEWER'), ['REVIEW']);
});

test('allows assigned staff to resume returned or revision-required tickets', () => {
    assert.deepEqual(
        getAllowedNextStatusesForRole({
            taskType: 'SUPPORT',
            status: 'RETURNED',
            allowedNextStatuses: ['IN_PROGRESS', 'REVIEW', 'ON_HOLD'],
        }, 'STAFF'),
        ['IN_PROGRESS', 'REVIEW', 'ON_HOLD'],
    );
    assert.deepEqual(
        getAllowedNextStatusesForRole({
            taskType: 'SUPPORT',
            status: 'REVISION_REQUIRED',
            allowedNextStatuses: ['IN_PROGRESS', 'ON_HOLD'],
        }, 'STAFF'),
        ['IN_PROGRESS', 'ON_HOLD'],
    );
});

test('allows staff to send assigned normal work to review', () => {
    assert.deepEqual(
        getAllowedNextStatusesForRole({
            taskType: 'NORMAL',
            status: 'DOING',
            allowedNextStatuses: ['PENDING_REVIEW', 'CANCELLED', 'ON_HOLD'],
        }, 'STAFF'),
        ['PENDING_REVIEW'],
    );
});

test('requires reviewers to use the dedicated action to start normal-task review', () => {
    assert.deepEqual(
        getAllowedNextStatusesForRole({
            taskType: 'NORMAL',
            status: 'PENDING_REVIEW',
            allowedNextStatuses: ['IN_REVIEW'],
        }, 'REVIEWER'),
        [],
    );
});

test('finds the dragged task by id instead of filtered list index', () => {
    const board = {
        TODO: [
            { id: 101, code: 'TASK-A' },
            { id: 205, code: 'TASK-B' },
        ],
        CONFIRMED: [{ id: 330, code: 'TASK-C' }],
    };

    assert.equal(findTaskByDraggableId(board, '205')?.code, 'TASK-B');
    assert.equal(findTaskByDraggableId(board, '999'), null);
});
