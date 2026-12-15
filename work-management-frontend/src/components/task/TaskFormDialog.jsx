import { useEffect, useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    TextField, Grid, Typography, Box, IconButton, InputAdornment,
    Alert, CircularProgress, Divider, MenuItem, FormControl, Select,
    InputLabel, Autocomplete, FormHelperText, Checkbox, FormControlLabel, Collapse,
} from '@mui/material';
import {
    Close, Assignment, Person, Category, Folder, Flag,
    CalendarToday, AttachFile, CloudUpload, Delete, ExpandMore, ExpandLess,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { taskApi } from '../../api/taskApi';
import { userApi } from '../../api/userApi';
import { reportApi } from '../../api/reportApi';
import { categoryApi } from '../../api/categoryApi';
import { attachmentApi } from '../../api/attachmentApi';
import useAuthStore from '../../store/authStore';
import WorkloadSummary from './WorkloadSummary';
import { TASK_TYPE_CONFIG } from '../ui/TaskTypeChip';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const schema = yup.object({
    title: yup
        .string()
        .min(3, 'Tiêu đề tối thiểu 3 ký tự')
        .max(200, 'Tiêu đề tối đa 200 ký tự')
        .required('Vui lòng nhập tiêu đề'),
    description: yup.string().max(5000, 'Mô tả tối đa 5000 ký tự').nullable(),
    assigneeId: yup
        .number()
        .transform((val, orig) => (orig === '' || orig === null || orig === undefined ? null : val))
        .nullable(),
    reviewerId: yup
        .number()
        .transform((val, orig) => (orig === '' || orig === null || orig === undefined ? null : val))
        .nullable(),
    categoryId: yup
        .number()
        .transform((val, orig) => (orig === '' || orig === null || orig === undefined ? null : val))
        .nullable(),
    parentTaskId: yup
        .number()
        .transform((val, orig) => (orig === '' || orig === null || orig === undefined ? null : val))
        .nullable(),
    sourceType: yup.string().max(100).nullable(),
    referenceCode: yup.string().max(200).nullable(),
    relatedUnit: yup.string().max(200).nullable(),
    requiredSubtask: yup.boolean().nullable(),
    supportImpactLevel: yup.string().when('taskType', {
        is: 'SUPPORT',
        then: (field) => field.required('Vui lòng chọn mức độ ảnh hưởng'),
        otherwise: (field) => field.nullable(),
    }),
    affectedScope: yup.string().when('taskType', {
        is: 'SUPPORT',
        then: (field) => field.required('Vui lòng chọn đối tượng bị ảnh hưởng'),
        otherwise: (field) => field.nullable(),
    }),
    taskType: yup.string().required('Vui lòng chọn loại công việc'),
    priority: yup.string().required('Vui lòng chọn mức độ ưu tiên'),
    startDate: yup.string().nullable(),
    dueDate: yup
        .string()
        .nullable()
        .test(
            'due-after-start',
            'Deadline phải sau ngày bắt đầu',
            function (value) {
                const { startDate } = this.parent;
                if (!startDate || !value) return true;
                return dayjs(value).isAfter(dayjs(startDate));
            }
        ),
    estimatedHours: yup.number()
        .transform((value, originalValue) => originalValue === '' ? null : value)
        .nullable()
        .min(0, 'Thời lượng dự kiến không được âm'),
}).required();

const TASK_TEMPLATES = [
    {
        id: 'incoming-document',
        name: 'Xử lý công văn đến',
        taskType: 'DOCUMENT_PROCESSING',
        title: 'Xử lý công văn đến',
        description: 'Tiếp nhận, phân loại và xử lý công văn theo yêu cầu.',
        priority: 'MEDIUM',
        estimatedHours: 4,
        execution: ['Kiểm tra số hiệu và đơn vị gửi', 'Phân loại nội dung', 'Soạn dự thảo phản hồi hoặc hướng xử lý'],
        acceptance: ['Thông tin công văn được ghi nhận chính xác', 'Kết quả xử lý đúng hạn và đúng thể thức'],
    },
    {
        id: 'digitize-textbook',
        name: 'Số hóa một bộ giáo trình',
        taskType: 'DOCUMENT_PROCESSING',
        title: 'Số hóa bộ giáo trình',
        description: 'Số hóa giáo trình, giữ nguyên cấu trúc và nội dung gốc.',
        priority: 'MEDIUM',
        estimatedHours: 8,
        execution: ['Kiểm tra đủ trang và chất lượng bản gốc', 'Quét và nhận dạng văn bản', 'Đặt tên, sắp xếp tệp theo quy định'],
        acceptance: ['Đủ trang, không mất nội dung', 'Tệp rõ nét, đúng định dạng và có thể tìm kiếm'],
    },
    {
        id: 'edit-digital-learning',
        name: 'Biên tập học liệu số',
        taskType: 'DOCUMENT_PROCESSING',
        title: 'Biên tập học liệu số',
        description: 'Biên tập học liệu theo chuẩn nội dung và định dạng của Trung tâm.',
        priority: 'MEDIUM',
        estimatedHours: 12,
        execution: ['Rà soát nội dung và nguồn trích dẫn', 'Chuẩn hóa bố cục, hình ảnh và định dạng', 'Kiểm tra hiển thị trên nền tảng'],
        acceptance: ['Nội dung chính xác, nhất quán', 'Học liệu hiển thị đầy đủ trên LMS'],
    },
    {
        id: 'lms-maintenance',
        name: 'Bảo trì máy chủ LMS định kỳ',
        taskType: 'MAINTENANCE',
        title: 'Bảo trì máy chủ LMS định kỳ',
        description: 'Thực hiện bảo trì theo lịch, hạn chế ảnh hưởng đến người dùng.',
        priority: 'HIGH',
        estimatedHours: 3,
        execution: ['Kiểm tra tải và dung lượng máy chủ', 'Sao lưu dữ liệu và cấu hình', 'Cài đặt bản cập nhật đã được duyệt'],
        acceptance: ['Dịch vụ LMS hoạt động ổn định', 'Có biên bản và xác nhận sao lưu'],
    },
    {
        id: 'technical-incident',
        name: 'Xử lý sự cố kỹ thuật',
        taskType: 'EMERGENCY',
        title: 'Xử lý sự cố kỹ thuật',
        description: 'Khoanh vùng ảnh hưởng, khôi phục dịch vụ và ghi nhận nguyên nhân.',
        priority: 'URGENT',
        estimatedHours: 2,
        execution: ['Ghi nhận thời điểm và phạm vi ảnh hưởng', 'Ưu tiên khôi phục dịch vụ', 'Thông báo tiến độ cho bên liên quan'],
        acceptance: ['Dịch vụ được khôi phục hoặc có phương án thay thế', 'Có nguyên nhân và biện pháp phòng ngừa'],
    },
];

const TASK_TYPE_FORM_CONFIG = {
    NORMAL: {
        guidance: 'Người giao được ghi nhận tự động là bạn. Ghi rõ nội dung, người thực hiện, hạn hoàn thành và kết quả cần đạt.',
        titleLabel: 'Tiêu đề công việc *',
        titlePlaceholder: 'VD: Soạn báo cáo, cập nhật dữ liệu',
        descriptionLabel: 'Nội dung công việc',
        descriptionPlaceholder: 'Mô tả yêu cầu và kết quả mong đợi...',
        assigneeLabel: 'Người thực hiện',
        priorityLabel: 'Mức độ ưu tiên *',
        startDateLabel: 'Ngày bắt đầu',
        dueDateLabel: 'Hạn hoàn thành',
        deliverableLabel: 'Kết quả đầu ra',
        deliverablePlaceholder: 'Kết quả cần bàn giao',
    },
    DOCUMENT_PROCESSING: {
        guidance: 'Ghi nguồn phát sinh, số hiệu hoặc mã tham chiếu và đơn vị liên quan. Quy trình kiểm tra/phê duyệt được cấu hình riêng cho từng công việc.',
        titleLabel: 'Tiêu đề xử lý *',
        titlePlaceholder: 'VD: Xử lý công văn, biên tập học liệu',
        descriptionLabel: 'Nội dung xử lý',
        descriptionPlaceholder: 'Mô tả yêu cầu xử lý văn bản, hồ sơ hoặc học liệu...',
        assigneeLabel: 'Người xử lý',
        priorityLabel: 'Mức độ ưu tiên *',
        startDateLabel: 'Ngày tiếp nhận',
        dueDateLabel: 'Hạn xử lý',
        deliverableLabel: 'Kết quả xử lý',
        deliverablePlaceholder: 'Bản đã xử lý, kết luận hoặc tài liệu hoàn thành',
    },
    SUPPORT: {
        guidance: 'Người yêu cầu được ghi nhận tự động là người tạo. Chọn mức độ, phạm vi ảnh hưởng và mức ưu tiên xử lý phù hợp.',
        titleLabel: 'Tiêu đề yêu cầu *',
        titlePlaceholder: 'VD: Hỗ trợ lỗi đăng nhập',
        descriptionLabel: 'Nội dung yêu cầu và liên hệ',
        descriptionPlaceholder: 'Mô tả lỗi, thông tin liên hệ và các bước đã thử...',
        assigneeLabel: 'Người xử lý',
        priorityLabel: 'Mức độ ưu tiên *',
        startDateLabel: 'Thời điểm tiếp nhận',
        dueDateLabel: 'Thời hạn mong muốn xử lý',
        deliverableLabel: 'Kết quả xử lý',
        deliverablePlaceholder: 'Cách xử lý và kết quả hỗ trợ',
    },
    MAINTENANCE: {
        guidance: 'Ghi chu kỳ và checklist trong mô tả; chức năng hiện tại chưa tự động tạo lịch lặp.',
        titleLabel: 'Hạng mục bảo trì *',
        titlePlaceholder: 'VD: Sao lưu dữ liệu hằng tuần',
        descriptionLabel: 'Chu kỳ và danh sách kiểm tra',
        descriptionPlaceholder: 'Ghi chu kỳ lặp và checklist cần thực hiện...',
        assigneeLabel: 'Người thực hiện',
        priorityLabel: 'Mức độ ưu tiên *',
        startDateLabel: 'Thời điểm thực hiện kế tiếp',
        dueDateLabel: 'Hạn hoàn thành đợt này',
        deliverableLabel: 'Kết quả kiểm tra',
        deliverablePlaceholder: 'Ghi nhận kết quả từng bước kiểm tra',
    },
    EMERGENCY: {
        guidance: 'Ghi thời điểm phát sinh, mức độ nghiêm trọng và hệ thống bị ảnh hưởng trong mô tả; chọn riêng mức ưu tiên xử lý.',
        titleLabel: 'Tóm tắt sự cố *',
        titlePlaceholder: 'VD: Máy chủ ngừng hoạt động',
        descriptionLabel: 'Hệ thống ảnh hưởng và diễn biến',
        descriptionPlaceholder: 'Ghi hệ thống bị ảnh hưởng, thời điểm và tác động...',
        assigneeLabel: 'Người xử lý',
        priorityLabel: 'Mức độ ưu tiên *',
        startDateLabel: 'Thời điểm phát sinh',
        dueDateLabel: 'Hạn xử lý mục tiêu',
        deliverableLabel: 'Kết quả khắc phục',
        deliverablePlaceholder: 'Ghi nguyên nhân và kết quả khắc phục',
    },
};

const SOURCE_TYPE_SUGGESTIONS = [
    'Công văn đến',
    'Công văn đi',
    'Tờ trình',
    'Kế hoạch học liệu số',
    'Hồ sơ kiểm định',
    'Yêu cầu hỗ trợ LMS',
    'Bảo trì hệ thống định kỳ',
];

const RELATED_UNIT_SUGGESTIONS = [
    'Ban Giám đốc',
    'Phòng Đào tạo',
    'Phòng Khảo thí & ĐBCL',
    'Phòng Hành chính - Tổng hợp',
    'Phòng Kế hoạch - Tài chính',
    'Các Khoa đào tạo',
];

const TaskFormDialog = ({
    open,
    onClose,
    task,
    onSuccess,
    initialParentTask = null,
    mode = 'create',
    defaultTaskType = 'NORMAL',
    ticketOnly = false,
}) => {
    const isEdit = !!task;
    const isChildCreate = !isEdit && mode === 'create-child';
    const { user } = useAuthStore();
    const isManagerTaskCreation = user?.role === 'MANAGER' && !ticketOnly && !isEdit;
    const canAssignReviewer = !ticketOnly && !isEdit && ['MANAGER', 'DIRECTOR'].includes(user?.role);
    const [assignees, setAssignees] = useState([]);
    const [reviewers, setReviewers] = useState([]);
    const [workloadByUser, setWorkloadByUser] = useState({});
    const [workloadAvailable, setWorkloadAvailable] = useState(null);
    const [categories, setCategories] = useState([]);
    const [taskOptions, setTaskOptions] = useState([]);
    const [parentTaskOptions, setParentTaskOptions] = useState([]);
    const [parentTaskSearch, setParentTaskSearch] = useState('');
    const [parentTasksLoading, setParentTasksLoading] = useState(false);
    const [loading, setLoading] = useState(false);
    const [inputFiles, setInputFiles] = useState([]);
    const [selectedTemplateId, setSelectedTemplateId] = useState('');
    const [showAdvancedLinks, setShowAdvancedLinks] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        watch,
        getValues,
        setValue,
        setError,
        clearErrors,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: yupResolver(schema),
        defaultValues: {
            title: '',
            description: '',
            assigneeId: null,
            reviewerId: null,
            categoryId: null,
            department: '',
            sourceType: '',
            referenceCode: '',
            relatedUnit: '',
            supportImpactLevel: '',
            affectedScope: '',
            parentTaskId: initialParentTask?.id || null,
            requiredSubtask: true,
            collaboratorIds: [],
            dependencyIds: [],
            taskType: defaultTaskType,
            requiresApproval: false,
            priority: 'MEDIUM',
            startDate: '',
            dueDate: '',
            estimatedHours: '',
            deliverable: '',
            actualHours: '',
            delayReason: '',
        },
    });

    useEffect(() => {
        if (open) {
            loadOptions();
        }
    }, [open, user?.id, user?.role]);

    useEffect(() => {
        if (open) {
            setInputFiles([]);
            setSelectedTemplateId('');
            setShowAdvancedLinks(isEdit && Boolean(task?.parentTask?.id));
            if (task) {
                reset({
                    title: task.title,
                    description: task.description || '',
                    assigneeId: task.assigneeId || null,
                    reviewerId: task.reviewerId || null,
                    categoryId: task.categoryId || null,
                    department: task.department || '',
                    sourceType: task.sourceType || '',
                    referenceCode: task.referenceCode || '',
                    relatedUnit: task.relatedUnit || '',
                    supportImpactLevel: task.supportImpactLevel || '',
                    affectedScope: task.affectedScope || '',
                    parentTaskId: task.parentTaskId || null,
                    requiredSubtask: task.requiredSubtask ?? true,
                    collaboratorIds: task.collaboratorIds || [],
                    dependencyIds: task.dependencyIds || [],
                    taskType: task.taskType || 'NORMAL',
                    requiresApproval: task.requiresApproval ?? false,
                    priority: task.priority || 'MEDIUM',
                    startDate: task.startDate
                        ? dayjs(task.startDate).format('YYYY-MM-DDTHH:mm')
                        : '',
                    dueDate: task.dueDate
                        ? dayjs(task.dueDate).format('YYYY-MM-DDTHH:mm')
                        : '',
                    estimatedHours: task.estimatedHours ?? '',
                    deliverable: task.deliverable || '',
                    actualHours: task.actualHours ?? '',
                    delayReason: task.delayReason || '',
                });
            } else {
                reset({
                    title: '',
                    description: '',
                    assigneeId: null,
                    reviewerId: null,
                    categoryId: null,
                    department: '',
                    sourceType: '',
                    referenceCode: '',
                    relatedUnit: '',
                    supportImpactLevel: '',
                    affectedScope: '',
                    parentTaskId: initialParentTask?.id || null,
                    requiredSubtask: true,
                    collaboratorIds: [],
                    dependencyIds: [],
                    taskType: defaultTaskType,
                    requiresApproval: false,
                    priority: 'MEDIUM',
                    startDate: '',
                    dueDate: '',
                    estimatedHours: '',
                    deliverable: '',
                    actualHours: '',
                    delayReason: '',
                });
            }
        }
    }, [open, task, reset, defaultTaskType, initialParentTask?.id, mode]);

    const addInputFiles = (files) => {
        const maxFileSize = 10 * 1024 * 1024;
        const selected = Array.from(files);
        const oversized = selected.filter((file) => file.size > maxFileSize);
        if (oversized.length) {
            toast.error('Mỗi tệp tải lên không được vượt quá 10 MB');
        }
        const valid = selected.filter((file) => file.size <= maxFileSize);
        setInputFiles((current) => [
            ...current,
            ...valid.map((file) => ({
                id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
                file,
                note: '',
            })),
        ]);
    };

    useEffect(() => {
        if (!open) return;
        taskApi.getAll({ size: 100 })
            .then((res) => setTaskOptions(
                (res.data.data?.content || []).filter((item) => item.id !== task?.id)
            ))
            .catch(() => toast.error('Không thể tải danh sách công việc liên quan'));
    }, [open, task?.id]);

    useEffect(() => {
        if (!open || isEdit || isChildCreate || ticketOnly) return undefined;
        let active = true;
        const timeout = setTimeout(() => {
            setParentTasksLoading(true);
            taskApi.getAll({
                keyword: parentTaskSearch.trim() || undefined,
                size: 100,
            })
                .then((res) => {
                    if (active) {
                        setParentTaskOptions((current) => {
                            const options = (res.data.data?.content || [])
                                .filter((item) => item.id !== task?.id);
                            const selectedParent = current.find(
                                (option) => option.id === getValues('parentTaskId')
                            );
                            if (selectedParent && !options.some((option) => option.id === selectedParent.id)) {
                                options.unshift(selectedParent);
                            }
                            return options;
                        });
                    }
                })
                .catch(() => {
                    if (active) toast.error('Không thể tải danh sách công việc cha');
                })
                .finally(() => {
                    if (active) setParentTasksLoading(false);
                });
        }, parentTaskSearch.trim() ? 250 : 0);
        return () => {
            active = false;
            clearTimeout(timeout);
        };
    }, [open, isEdit, isChildCreate, ticketOnly, parentTaskSearch, task?.id]);

    const loadOptions = async () => {
        setLoading(true);
        setWorkloadAvailable(null);
        try {
            const [usersResult, staffResult, managerResult, reviewersResult, categoriesResult, workloadResult] = await Promise.allSettled([
                userApi.lookup(),
                userApi.lookup('STAFF'),
                userApi.lookup('MANAGER'),
                userApi.lookup('REVIEWER'),
                categoryApi.getAll({ active: true }),
                canAssignReviewer ? reportApi.getWorkloadReport() : Promise.resolve(null),
            ]);

            const lookupUsers = (result) => result.status === 'fulfilled'
                ? result.value.data.data || []
                : [];
            const allUsers = lookupUsers(usersResult);
            const staffUsers = lookupUsers(staffResult);
            const managerUsers = lookupUsers(managerResult);
            const availableAssignees = staffUsers.length || managerUsers.length
                ? [...(user?.role === 'DIRECTOR'
                    ? [...managerUsers, ...staffUsers]
                    : staffUsers)]
                : allUsers.filter((person) => user?.role === 'DIRECTOR'
                    ? ['MANAGER', 'STAFF'].includes(person.role)
                    : person.role === 'STAFF');
            setAssignees(user?.role === 'DIRECTOR'
                ? availableAssignees.filter((assignee) => ['MANAGER', 'STAFF'].includes(assignee.role))
                : user?.role === 'MANAGER'
                    ? availableAssignees.filter((assignee) =>
                        !user.department || assignee.department?.toLowerCase() === user.department.toLowerCase())
                    : availableAssignees);
            const availableReviewers = lookupUsers(reviewersResult).length
                ? lookupUsers(reviewersResult)
                : allUsers.filter((person) => person.role === 'REVIEWER');
            if (reviewersResult.status === 'rejected') {
                toast.error('Không thể tải danh sách kiểm tra viên');
            }
            setReviewers(availableReviewers);
            const workloadRows = canAssignReviewer && workloadResult.status === 'fulfilled'
                ? workloadResult.value.data.data || []
                : [];
            setWorkloadByUser(Object.fromEntries(
                workloadRows.map((item) => [String(item.userId), item])
            ));
            setWorkloadAvailable(canAssignReviewer
                ? workloadResult.status === 'fulfilled'
                : null);
            if (canAssignReviewer) {
                setValue('reviewerId', availableReviewers.length === 1 ? availableReviewers[0].id : null);
            }
            const availableCategories = categoriesResult.status === 'fulfilled'
                ? categoriesResult.value.data.data || []
                : [];
            if (task?.categoryId && !availableCategories.some((category) => category.id === task.categoryId)) {
                availableCategories.push({
                    id: task.categoryId,
                    name: `${task.categoryName || 'Danh mục'} (đã vô hiệu hóa)`,
                    active: false,
                });
            }
            setCategories(availableCategories);
        } finally {
            setLoading(false);
        }
    };

    const applyTemplate = (templateId) => {
        setSelectedTemplateId(templateId);
        const template = TASK_TEMPLATES.find((item) => item.id === templateId);
        if (!template) return;
        const formatChecklist = (items) => items.map((item) => `[ ] ${item}`).join('\n');
        setValue('title', template.title);
        setValue('taskType', template.taskType);
        setValue('priority', template.priority);
        setValue('estimatedHours', template.estimatedHours);
        setValue('description', `${template.description}\n\nCHECKLIST THỰC HIỆN:\n${formatChecklist(template.execution)}`);
        setValue('deliverable', `CHECKLIST NGHIỆM THU:\n${formatChecklist(template.acceptance)}`);
    };

    const onSubmit = async (data) => {
        try {
            clearErrors(['assigneeId']);
            if (isChildCreate && !initialParentTask?.id) {
                toast.error('Không tìm thấy công việc cha để tạo công việc con');
                return;
            }
            if (isManagerTaskCreation && !data.assigneeId) {
                setError('assigneeId', {
                    type: 'manual',
                    message: 'Vui lòng chọn Nhân viên được giao công việc',
                });
                return;
            }

            const payload = {
                ...data,
                requiresApproval: data.taskType !== 'SUPPORT' && Boolean(data.requiresApproval),
                assigneeId: data.assigneeId || null,
                reviewerId: canAssignReviewer ? data.reviewerId || null : null,
                categoryId: data.categoryId || null,
                department: data.department || assignees.find((assignee) => assignee.id === data.assigneeId)?.department || null,
                parentTaskId: data.parentTaskId || null,
                clearParentTask: isEdit && !data.parentTaskId,
                requiredSubtask: data.requiredSubtask ?? true,
                collaboratorIds: isEdit ? data.collaboratorIds || [] : data.collaboratorIds?.length ? data.collaboratorIds : null,
                dependencyIds: isEdit ? data.dependencyIds || [] : data.dependencyIds?.length ? data.dependencyIds : null,
                startDate: data.startDate || null,
                dueDate: data.dueDate || null,
                estimatedHours: data.estimatedHours === '' || data.estimatedHours === null
                    || data.estimatedHours === undefined
                    ? null
                    : Number(data.estimatedHours),
                deliverable: data.deliverable || null,
                supportImpactLevel: data.supportImpactLevel || null,
                affectedScope: data.affectedScope || null,
                actualHours: isEdit
                    ? (data.actualHours === '' ? 0 : Number(data.actualHours))
                    : 0,
                delayReason: data.delayReason || null,
            };

            if (isEdit) {
                await taskApi.update(task.id, payload, { skipToast: true });
                toast.success('Cập nhật công việc thành công');
            } else {
                const response = ticketOnly
                    ? await taskApi.createTicket(payload, { skipToast: true })
                    : await taskApi.create(payload, { skipToast: true });
                const createdTaskId = response.data.data.id;
                const results = await Promise.allSettled(inputFiles.map(({ file, note }) =>
                    attachmentApi.upload(createdTaskId, file, 'INPUT', note)
                ));
                const failedUploads = results.filter((result) => result.status === 'rejected').length;
                if (failedUploads) {
                    toast.error(`Đã tạo ${ticketOnly ? 'Ticket' : 'công việc'}, nhưng tải lên thất bại ${failedUploads} tệp`);
                } else {
                    toast.success(ticketOnly
                        ? 'Gửi yêu cầu hỗ trợ thành công'
                        : 'Tạo công việc thành công');
                }
            }
            onSuccess?.();
            onClose();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Không thể lưu công việc', {
                id: 'task-save-error',
            });
        }
    };

    const selectedTaskType = watch('taskType');
    const taskTypeForm = TASK_TYPE_FORM_CONFIG[selectedTaskType] || TASK_TYPE_FORM_CONFIG.NORMAL;
    const approvalSettingDisabled = isEdit && task?.status !== 'TODO';
    const linkedParentTask = initialParentTask || task?.parentTask || null;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: 3,
                    maxHeight: 'calc(100vh - 48px)',
                },
            }}
        >
            <DialogTitle
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    pb: 2,
                    borderBottom: '1px solid #f1f5f9',
                }}
            >
                <Box display="flex" alignItems="center" gap={2}>
                    <Box
                        sx={{
                            width: 40,
                            height: 40,
                            borderRadius: 2,
                            bgcolor: isEdit ? '#eff6ff' : ticketOnly ? '#fef3c7' : '#ecfdf5',
                            color: isEdit ? '#2563eb' : ticketOnly ? '#d97706' : '#10b981',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Assignment />
                    </Box>
                    <Box>
                        <Typography variant="h6" fontWeight={600}>
                            {isEdit
                                ? 'Chỉnh sửa công việc'
                                : isChildCreate
                                    ? 'Tạo công việc con'
                                : ticketOnly
                                    ? 'Tạo yêu cầu hỗ trợ'
                                    : 'Tạo công việc mới'}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                            {isEdit
                                ? 'Cập nhật thông tin công việc'
                                : isChildCreate
                                    ? 'Tạo công việc con cho công việc cha đã chọn'
                                : ticketOnly
                                    ? 'Mô tả sự cố và cung cấp thông tin để bộ phận phụ trách tiếp nhận, phân công xử lý'
                                    : 'Điền thông tin để tạo công việc mới'}
                        </Typography>
                    </Box>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <Close />
                </IconButton>
            </DialogTitle>

            <form onSubmit={handleSubmit(onSubmit)}>
                <DialogContent sx={{ p: 2, pt: 2, overflowY: 'auto' }}>
                    <Grid container spacing={1.5}>
                        {!isEdit && !ticketOnly && (
                            <Grid size={{ xs: 12 }}>
                                <FormControl fullWidth size="small">
                                    <InputLabel id="task-template-label">Mẫu công việc (không bắt buộc)</InputLabel>
                                    <Select
                                        labelId="task-template-label"
                                        label="Mẫu công việc (không bắt buộc)"
                                        displayEmpty
                                        value={selectedTemplateId}
                                        onChange={(event) => applyTemplate(event.target.value)}
                                    >
                                        <MenuItem value="">-- Chọn mẫu --</MenuItem>
                                        {TASK_TEMPLATES.map((template) => (
                                            <MenuItem key={template.id} value={template.id}>{template.name}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <Typography variant="caption" color="text.secondary">
                                    Có thể chỉnh sửa tiêu đề, mô tả và checklist sau khi chọn mẫu.
                                </Typography>
                            </Grid>
                        )}
                        {/* Section 1 */}
                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                    color: '#94a3b8',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                {ticketOnly ? 'Thông tin sự cố' : 'Thông tin cơ bản'}
                            </Typography>
                            <Divider sx={{ mt: 1 }} />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {taskTypeForm.titleLabel}
                            </Typography>
                            <TextField
                                {...register('title')}
                                fullWidth
                                size="small"
                                placeholder={taskTypeForm.titlePlaceholder}
                                error={!!errors.title}
                                helperText={errors.title?.message}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <Assignment
                                                    sx={{ color: '#94a3b8', fontSize: 20 }}
                                                />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        {!ticketOnly && !isEdit && (
                            <Grid size={{ xs: 12 }}>
                                {isChildCreate ? (
                                    <Alert severity="info">
                                        <Typography variant="body2" fontWeight={600}>
                                            Công việc cha
                                        </Typography>
                                        <Typography variant="body2">
                                            {linkedParentTask?.code || `#${linkedParentTask?.id}`} — {linkedParentTask?.title}
                                        </Typography>
                                    </Alert>
                                ) : (
                                    <Controller
                                        name="parentTaskId"
                                        control={control}
                                        render={({ field }) => (
                                            <Autocomplete
                                                options={parentTaskOptions}
                                                value={parentTaskOptions.find((option) => option.id === field.value) || null}
                                                getOptionLabel={(option) => `${option.code || `#${option.id}`} — ${option.title || ''}`}
                                                isOptionEqualToValue={(option, value) => option.id === value.id}
                                                loading={parentTasksLoading}
                                                onInputChange={(_, value, reason) => {
                                                    if (reason === 'input' || reason === 'clear') {
                                                        setParentTaskSearch(value);
                                                    }
                                                }}
                                                onChange={(_, option) => field.onChange(option?.id ?? null)}
                                                noOptionsText={parentTaskSearch.trim()
                                                    ? 'Không tìm thấy công việc phù hợp'
                                                    : 'Không có công việc phù hợp'}
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        label="Công việc cha (không bắt buộc)"
                                                        placeholder="Tìm theo mã hoặc tên công việc"
                                                        helperText="Để trống nếu đây là công việc độc lập"
                                                        slotProps={{
                                                            ...params.slotProps,
                                                            input: {
                                                                ...params.slotProps.input,
                                                                endAdornment: (
                                                                    <>
                                                                        {parentTasksLoading ? <CircularProgress color="inherit" size={18} /> : null}
                                                                        {params.slotProps.input.endAdornment}
                                                                    </>
                                                                ),
                                                            },
                                                        }}
                                                    />
                                                )}
                                            />
                                        )}
                                    />
                                )}
                            </Grid>
                        )}

                        <Grid size={{ xs: 12 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {taskTypeForm.descriptionLabel}
                            </Typography>
                            <TextField
                                {...register('description')}
                                fullWidth
                                multiline
                                rows={3}
                                size="small"
                                placeholder={taskTypeForm.descriptionPlaceholder}
                                error={!!errors.description}
                                helperText={errors.description?.message}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 4 }}>
                            <Typography variant="body2" fontWeight={600} mb={1}>Nguồn phát sinh</Typography>
                            <Controller
                                name="sourceType"
                                control={control}
                                render={({ field }) => (
                                    <Autocomplete
                                        freeSolo
                                        size="small"
                                        options={SOURCE_TYPE_SUGGESTIONS}
                                        value={field.value || ''}
                                        onChange={(_, value) => field.onChange(value || '')}
                                        onInputChange={(_, value) => field.onChange(value)}
                                        renderInput={(params) => (
                                            <TextField {...params} placeholder="VD: Công văn đến, Học liệu số" />
                                        )}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <Typography variant="body2" fontWeight={600} mb={1}>Số hiệu / mã tham chiếu</Typography>
                            <TextField
                                {...register('referenceCode')}
                                fullWidth
                                size="small"
                                placeholder="VD: CV-123/CTDS, HS-2026-001"
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <Typography variant="body2" fontWeight={600} mb={1}>Đơn vị liên quan</Typography>
                            <Controller
                                name="relatedUnit"
                                control={control}
                                render={({ field }) => (
                                    <Autocomplete
                                        freeSolo
                                        size="small"
                                        options={RELATED_UNIT_SUGGESTIONS}
                                        value={field.value || ''}
                                        onChange={(_, value) => field.onChange(value || '')}
                                        onInputChange={(_, value) => field.onChange(value)}
                                        renderInput={(params) => (
                                            <TextField {...params} placeholder="VD: Phòng Đào tạo" />
                                        )}
                                    />
                                )}
                            />
                        </Grid>

                        {/* Section 2 */}
                        <Grid size={12} sx={{ mt: 1 }}>
                            <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                    color: '#94a3b8',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                {ticketOnly ? 'Phân loại & Phân công sự cố' : 'Phân loại & Phân công'}
                            </Typography>
                            <Divider sx={{ mt: 1 }} />
                        </Grid>

                        {!ticketOnly && <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {isManagerTaskCreation ? 'Nhân viên thực hiện *' : taskTypeForm.assigneeLabel}
                            </Typography>
                            <Controller
                                name="assigneeId"
                                control={control}
                                render={({ field }) => (
                                    <FormControl fullWidth size="small" error={!!errors.assigneeId}>
                                        <Select
                                            {...field}
                                            displayEmpty
                                            disabled={assignees.length === 0}
                                            value={field.value ?? ''}
                                            onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
                                            startAdornment={
                                                <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                    <Person
                                                        sx={{
                                                            color: '#94a3b8',
                                                            fontSize: 20,
                                                        }}
                                                    />
                                                </InputAdornment>
                                            }
                                        >
                                            <MenuItem value="">
                                                <em>-- Chưa gán --</em>
                                            </MenuItem>
                                            {assignees.map((u) => (
                                                <MenuItem key={u.id} value={u.id}>
                                                    <Box>
                                                        <Typography variant="body2">
                                                            {u.fullName} ({u.username})
                                                        </Typography>
                                                        <WorkloadSummary
                                                            person={u}
                                                            workload={workloadByUser[String(u.id)]}
                                                        />
                                                    </Box>
                                                </MenuItem>
                                            ))}
                                        </Select>
                                        {errors.assigneeId && <FormHelperText>{errors.assigneeId.message}</FormHelperText>}
                                        {!errors.assigneeId && assignees.length === 0 && (
                                            <FormHelperText error>
                                                Không có nhân sự đang hoạt động phù hợp để giao việc.
                                            </FormHelperText>
                                        )}
                                    </FormControl>
                                )}
                            />
                        </Grid>}

                        {canAssignReviewer && (
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <Typography
                                    variant="body2"
                                    fontWeight={600}
                                    mb={1}
                                    sx={{ color: '#334155' }}
                                >
                                    Kiểm tra viên (Reviewer)
                                </Typography>
                                <Controller
                                    name="reviewerId"
                                    control={control}
                                    render={({ field }) => (
                                        <FormControl fullWidth size="small">
                                            <Select
                                                {...field}
                                                displayEmpty
                                                disabled={reviewers.length === 0}
                                                value={field.value ?? ''}
                                                onChange={(event) => field.onChange(
                                                    event.target.value === '' ? null : Number(event.target.value)
                                                )}
                                                startAdornment={
                                                    <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                        <Person sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </InputAdornment>
                                                }
                                            >
                                                <MenuItem value="">
                                                    <em>-- Chưa gán kiểm tra viên --</em>
                                                </MenuItem>
                                                {reviewers.map((reviewer) => (
                                                    <MenuItem key={reviewer.id} value={reviewer.id}>
                                                        <Box>
                                                            <Typography variant="body2">
                                                                {reviewer.fullName} ({reviewer.username})
                                                            </Typography>
                                                            <WorkloadSummary
                                                                person={reviewer}
                                                                workload={workloadByUser[String(reviewer.id)]}
                                                            />
                                                        </Box>
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                            <FormHelperText>
                                                {reviewers.length === 0
                                                    ? 'Chưa có Kiểm tra viên đang hoạt động.'
                                                    : reviewers.length === 1
                                                        ? 'Tự động gán kiểm tra viên duy nhất đang hoạt động.'
                                                        : 'Chọn người chịu trách nhiệm kiểm thử công việc này.'}
                                            </FormHelperText>
                                        </FormControl>
                                    )}
                                />
                            </Grid>
                        )}
                        {workloadAvailable === false && (
                            <Grid size={{ xs: 12 }}>
                                <Alert severity="info">
                                    Dữ liệu tải việc hiện chưa khả dụng; bạn vẫn có thể chọn nhân sự.
                                </Alert>
                            </Grid>
                        )}

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                Loại công việc *
                            </Typography>
                            <Controller
                                name="taskType"
                                control={control}
                                render={({ field }) => (
                                    <FormControl fullWidth size="small">
                                        <Select
                                            {...field}
                                            value={field.value || 'NORMAL'}
                                            disabled={ticketOnly}  // luôn là SUPPORT khi gửi ticket
                                            onChange={(event) => {
                                                const taskType = event.target.value;
                                                field.onChange(taskType);
                                                if (taskType === 'SUPPORT') {
                                                    setValue('requiresApproval', false);
                                                }
                                            }}
                                        >
                                            {Object.entries(TASK_TYPE_CONFIG).map(([key, config]) => {
                                                const Icon = config.icon;
                                                return (
                                                    <MenuItem key={key} value={key}>
                                                        <Box display="flex" alignItems="center" gap={1}>
                                                            <Icon sx={{ fontSize: 18, color: config.color }} />
                                                            <Box>
                                                                <Typography variant="body2" fontWeight={600} sx={{ color: config.color }}>
                                                                    {config.label}
                                                                </Typography>
                                                            </Box>
                                                        </Box>
                                                    </MenuItem>
                                                );
                                            })}
                                        </Select>
                                    </FormControl>
                                )}
                            />
                        </Grid>

                        {selectedTaskType !== 'SUPPORT' && !ticketOnly && (
                            <Grid size={{ xs: 12 }}>
                                <Controller
                                    name="requiresApproval"
                                    control={control}
                                    render={({ field }) => (
                                        <FormControlLabel
                                            control={
                                                <Checkbox
                                                    checked={Boolean(field.value)}
                                                    onChange={(event) => field.onChange(event.target.checked)}
                                                    disabled={approvalSettingDisabled}
                                                />
                                            }
                                            label="Yêu cầu Ban Giám Đốc phê duyệt sau khi kiểm tra"
                                        />
                                    )}
                                />
                                <Typography variant="body2" color="textSecondary">
                                    {watch('requiresApproval')
                                        ? 'Kiểm tra viên xác nhận đạt sẽ chuyển công việc sang chờ Ban Giám Đốc phê duyệt.'
                                        : 'Kiểm tra viên xác nhận đạt sẽ hoàn tất công việc.'}
                                    {approvalSettingDisabled && ' Không thể thay đổi sau khi quy trình đã bắt đầu.'}
                                </Typography>
                            </Grid>
                        )}
                        <Grid size={{ xs: 12 }}>
                            <Alert severity="info" sx={{ py: 0 }}>
                                {taskTypeForm.guidance}
                            </Alert>
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {taskTypeForm.priorityLabel}
                            </Typography>
                            <Controller
                                name="priority"
                                control={control}
                                render={({ field }) => (
                                    <FormControl fullWidth size="small">
                                        <Select
                                            {...field}
                                            value={field.value || 'MEDIUM'}
                                            startAdornment={
                                                <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                    <Flag
                                                        sx={{
                                                            color: '#94a3b8',
                                                            fontSize: 20,
                                                        }}
                                                    />
                                                </InputAdornment>
                                            }
                                        >
                                            <MenuItem value="LOW">Thấp</MenuItem>
                                            <MenuItem value="MEDIUM">
                                                Trung bình
                                            </MenuItem>
                                            <MenuItem value="HIGH">Cao</MenuItem>
                                            <MenuItem value="URGENT">
                                                Khẩn cấp
                                            </MenuItem>
                                        </Select>
                                    </FormControl>
                                )}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {ticketOnly ? 'Loại sự cố' : 'Danh mục'}
                            </Typography>
                            <Controller
                                name="categoryId"
                                control={control}
                                render={({ field }) => (
                                    <FormControl fullWidth size="small">
                                        <Select
                                            {...field}
                                            displayEmpty
                                            value={field.value ?? ''}
                                            onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
                                            startAdornment={
                                                <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                    <Category
                                                        sx={{
                                                            color: '#94a3b8',
                                                            fontSize: 20,
                                                        }}
                                                    />
                                                </InputAdornment>
                                            }
                                        >
                                            <MenuItem value="">
                                                <em>-- Chưa chọn --</em>
                                            </MenuItem>
                                            {categories.map((c) => (
                                                <MenuItem key={c.id} value={c.id} disabled={!c.active}>
                                                    <Box
                                                        display="flex"
                                                        alignItems="center"
                                                        gap={1}
                                                    >
                                                        <Box
                                                            sx={{
                                                                width: 10,
                                                                height: 10,
                                                                borderRadius: '50%',
                                                                bgcolor:
                                                                    c.color || '#2563eb',
                                                            }}
                                                        />
                                                        {c.name}
                                                    </Box>
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                )}
                            />
                        </Grid>

                        {selectedTaskType === 'SUPPORT' && (
                            <>
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Controller
                                        name="supportImpactLevel"
                                        control={control}
                                        render={({ field }) => (
                                            <FormControl fullWidth size="small" error={!!errors.supportImpactLevel}>
                                                <InputLabel id="ticket-impact-level-label">Mức độ ảnh hưởng *</InputLabel>
                                                <Select
                                                    {...field}
                                                    labelId="ticket-impact-level-label"
                                                    label="Mức độ ảnh hưởng *"
                                                    value={field.value || ''}
                                                >
                                                    <MenuItem value=""><em>Chọn mức độ</em></MenuItem>
                                                    <MenuItem value="LOW">Thấp</MenuItem>
                                                    <MenuItem value="MEDIUM">Trung bình</MenuItem>
                                                    <MenuItem value="HIGH">Cao</MenuItem>
                                                    <MenuItem value="CRITICAL">Nghiêm trọng</MenuItem>
                                                </Select>
                                                <FormHelperText>{errors.supportImpactLevel?.message}</FormHelperText>
                                            </FormControl>
                                        )}
                                    />
                                </Grid>
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Controller
                                        name="affectedScope"
                                        control={control}
                                        render={({ field }) => (
                                            <FormControl fullWidth size="small" error={!!errors.affectedScope}>
                                                <InputLabel id="ticket-affected-scope-label">Đối tượng bị ảnh hưởng *</InputLabel>
                                                <Select
                                                    {...field}
                                                    labelId="ticket-affected-scope-label"
                                                    label="Đối tượng bị ảnh hưởng *"
                                                    value={field.value || ''}
                                                >
                                                    <MenuItem value=""><em>Chọn phạm vi</em></MenuItem>
                                                    <MenuItem value="INDIVIDUAL">Cá nhân</MenuItem>
                                                    <MenuItem value="GROUP">Nhóm người dùng</MenuItem>
                                                    <MenuItem value="UNIT">Một đơn vị</MenuItem>
                                                    <MenuItem value="SYSTEM_WIDE">Toàn hệ thống</MenuItem>
                                                </Select>
                                                <FormHelperText>{errors.affectedScope?.message}</FormHelperText>
                                            </FormControl>
                                        )}
                                    />
                                </Grid>
                            </>
                        )}

                        {isManagerTaskCreation && (
                            <Grid size={{ xs: 12 }}>
                                <Typography variant="body2" color="text.secondary">
                                    Chọn Nhân viên đang hoạt động trong bộ phận của bạn.
                                </Typography>
                            </Grid>
                        )}

                        {/* Section 3 */}
                        <Grid size={12} sx={{ mt: 1 }}>
                            <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                    color: '#94a3b8',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Thời gian
                            </Typography>
                            <Divider sx={{ mt: 1 }} />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {taskTypeForm.startDateLabel}
                            </Typography>
                            <TextField
                                {...register('startDate')}
                                fullWidth
                                size="small"
                                type="datetime-local"
                                error={!!errors.startDate}
                                helperText={errors.startDate?.message}
                                slotProps={{
                                    inputLabel: { shrink: true },
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <CalendarToday
                                                    sx={{ color: '#94a3b8', fontSize: 18 }}
                                                />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography
                                variant="body2"
                                fontWeight={600}
                                mb={1}
                                sx={{ color: '#334155' }}
                            >
                                {taskTypeForm.dueDateLabel}
                            </Typography>
                            <TextField
                                {...register('dueDate')}
                                fullWidth
                                size="small"
                                type="datetime-local"
                                error={!!errors.dueDate}
                                helperText={errors.dueDate?.message}
                                slotProps={{
                                    inputLabel: { shrink: true },
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start" sx={{ pointerEvents: 'none' }}>
                                                <CalendarToday
                                                    sx={{ color: '#94a3b8', fontSize: 18 }}
                                                />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Grid>

                        {!ticketOnly && (
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <Typography variant="body2" fontWeight={600} mb={1}>
                                    Thời lượng dự kiến (giờ)
                                </Typography>
                                <TextField
                                    {...register('estimatedHours')}
                                    type="number"
                                    fullWidth
                                    size="small"
                                    slotProps={{ htmlInput: { min: 0, step: 0.5 } }}
                                    error={!!errors.estimatedHours}
                                    helperText={errors.estimatedHours?.message}
                                />
                            </Grid>
                        )}

                        {(!ticketOnly || !isEdit) && (
                            <>
                                {!isEdit && (
                                    <Grid size={{ xs: 12 }}>
                                        <Typography variant="body2" fontWeight={600} mb={1}>
                                            {ticketOnly ? 'Tệp đính kèm sự cố' : 'Tài liệu đầu vào (INPUT)'}
                                        </Typography>
                                        <Box
                                            component="label"
                                            onDragOver={(event) => event.preventDefault()}
                                            onDrop={(event) => {
                                                event.preventDefault();
                                                addInputFiles(event.dataTransfer.files);
                                            }}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1.5,
                                                p: 2,
                                                border: '1px dashed #94a3b8',
                                                borderRadius: 2,
                                                cursor: 'pointer',
                                                bgcolor: '#f8fafc',
                                                '&:hover': { borderColor: '#2563eb', bgcolor: '#eff6ff' },
                                            }}
                                        >
                                            <CloudUpload color="primary" />
                                            <Box>
                                                <Typography variant="body2" fontWeight={600}>
                                                    Chọn hoặc kéo thả tệp vào đây
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    Nhiều tệp, tối đa 10 MB mỗi tệp
                                                </Typography>
                                            </Box>
                                            <input
                                                hidden
                                                type="file"
                                                multiple
                                                onChange={(event) => {
                                                    addInputFiles(event.target.files);
                                                    event.target.value = '';
                                                }}
                                            />
                                        </Box>
                                        {inputFiles.map(({ id, file, note }) => (
                                            <Box key={id} display="flex" gap={1} alignItems="center" mt={1}>
                                                <AttachFile fontSize="small" color="action" />
                                                <Box flex={1} minWidth={0}>
                                                    <Typography variant="body2" noWrap>
                                                        {file.name} · {(file.type.split('/').pop() || file.name.split('.').pop()).toUpperCase()} ·
                                                        {' '}{(file.size / (1024 * 1024)).toFixed(2)} MB
                                                    </Typography>
                                                    <TextField
                                                        size="small"
                                                        fullWidth
                                                        placeholder="Ghi chú cho tài liệu (không bắt buộc)"
                                                        value={note}
                                                        onChange={(event) => setInputFiles((current) => current.map((item) =>
                                                            item.id === id ? { ...item, note: event.target.value } : item
                                                        ))}
                                                        sx={{ mt: 0.5 }}
                                                    />
                                                </Box>
                                                <IconButton
                                                    size="small"
                                                    aria-label="Xóa tệp"
                                                    onClick={() => setInputFiles((current) => current.filter((item) => item.id !== id))}
                                                >
                                                    <Delete fontSize="small" />
                                                </IconButton>
                                            </Box>
                                        ))}
                                    </Grid>
                                )}
                                {!ticketOnly && (
                                    <>
                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="body2" fontWeight={600} mb={1}>
                                        {taskTypeForm.deliverableLabel}
                                    </Typography>
                                    <TextField
                                        {...register('deliverable')}
                                        fullWidth
                                        multiline
                                        minRows={2}
                                        size="small"
                                        placeholder={taskTypeForm.deliverablePlaceholder}
                                    />
                                </Grid>
                                <Grid size={{ xs: 12 }}>
                                    <Button
                                        size="small"
                                        color="inherit"
                                        endIcon={showAdvancedLinks ? <ExpandLess /> : <ExpandMore />}
                                        onClick={() => setShowAdvancedLinks((prev) => !prev)}
                                        sx={{ textTransform: 'none', fontWeight: 600, color: '#475569' }}
                                    >
                                        {showAdvancedLinks ? 'Thu gọn liên kết & phối hợp nâng cao' : 'Mở rộng liên kết cha/con, người phối hợp & phụ thuộc'}
                                    </Button>
                                </Grid>
                                <Grid size={{ xs: 12 }}>
                                    <Collapse in={showAdvancedLinks} unmountOnExit={false}>
                                        <Grid container spacing={1.5}>
                                {isEdit && <Grid size={{ xs: 12, sm: 6 }}>
                                    <Controller
                                        name="parentTaskId"
                                        control={control}
                                        render={({ field }) => (
                                            <FormControl fullWidth size="small">
                                                <InputLabel>Công việc cha</InputLabel>
                                                <Select
                                                    {...field}
                                                    value={field.value ?? ''}
                                                    label="Công việc cha"
                                                    onChange={(e) => field.onChange(e.target.value || null)}
                                                >
                                                    <MenuItem value="">Không có</MenuItem>
                                                    {taskOptions.map((option) => (
                                                        <MenuItem key={option.id} value={option.id}>{option.code} — {option.title}</MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        )}
                                    />
                                </Grid>}
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Controller
                                        name="requiredSubtask"
                                        control={control}
                                        render={({ field }) => (
                                            <FormControlLabel
                                                control={<Checkbox checked={Boolean(field.value)} onChange={(_, checked) => field.onChange(checked)} />}
                                                label="Công việc con bắt buộc"
                                            />
                                        )}
                                    />
                                </Grid>
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Controller
                                        name="collaboratorIds"
                                        control={control}
                                        render={({ field }) => (
                                            <Autocomplete
                                                multiple
                                                options={assignees.filter((option) => option.id !== user?.id)}
                                                getOptionLabel={(option) => option.fullName || option.username || ''}
                                                value={assignees.filter((option) => field.value?.includes(option.id))}
                                                onChange={(_, selected) => field.onChange(selected.map((option) => option.id))}
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        size="small"
                                                        label="Người phối hợp"
                                                        placeholder="Chọn nhân sự"
                                                        helperText="Có thể xem và trao đổi về công việc, không thay thế người thực hiện."
                                                    />
                                                )}
                                            />
                                        )}
                                    />
                                </Grid>
                                <Grid size={{ xs: 12 }}>
                                    <Controller
                                        name="dependencyIds"
                                        control={control}
                                        render={({ field }) => (
                                            <Autocomplete
                                                multiple
                                                options={taskOptions}
                                                getOptionLabel={(option) => `${option.code} — ${option.title}`}
                                                value={taskOptions.filter((option) => field.value?.includes(option.id))}
                                                onChange={(_, selected) => field.onChange(selected.map((option) => option.id))}
                                                renderInput={(params) => (
                                                    <TextField {...params} size="small" label="Công việc phải hoàn thành trước" placeholder="Chọn công việc phụ thuộc" />
                                                )}
                                            />
                                        )}
                                    />
                                </Grid>
                                        </Grid>
                                    </Collapse>
                                </Grid>
                                {isEdit && (
                                    <>
                                        <Grid size={{ xs: 12, sm: 6 }}>
                                            <TextField
                                                {...register('actualHours')}
                                                type="number"
                                                fullWidth
                                                size="small"
                                                label="Thời lượng thực tế (giờ)"
                                                slotProps={{ htmlInput: { min: 0, max: 99999.99, step: 0.25 } }}
                                            />
                                        </Grid>
                                        <Grid size={{ xs: 12, sm: 6 }}>
                                            <TextField
                                                {...register('delayReason')}
                                                fullWidth
                                                size="small"
                                                label="Lý do chậm/trễ"
                                            />
                                        </Grid>
                                    </>
                                )}
                                    </>
                                )}
                            </>
                        )}

                    </Grid>
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        py: 2,
                        borderTop: '1px solid #f1f5f9',
                        gap: 1,
                    }}
                >
                    <Button onClick={onClose} variant="outlined" disabled={isSubmitting}>
                        Hủy
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={isSubmitting}
                        startIcon={
                            isSubmitting ? (
                                <CircularProgress size={18} color="inherit" />
                            ) : null
                        }
                        sx={{
                            background:
                                'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                            '&:hover': {
                                background:
                                    'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
                            },
                        }}
                    >
                        {isSubmitting
                            ? 'Đang xử lý...'
                            : isEdit
                            ? 'Cập nhật'
                            : isChildCreate
                            ? 'Tạo công việc con'
                            : ticketOnly
                            ? 'Gửi yêu cầu hỗ trợ'
                            : 'Tạo công việc'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default TaskFormDialog;