package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.DepartmentRequest;
import com.qnu.workmanagement.dto.response.DepartmentDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Department;
import com.qnu.workmanagement.model.entity.User;
import com.qnu.workmanagement.repository.DepartmentRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import com.qnu.workmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DepartmentService {
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final TaskRepository taskRepository;

    @Transactional(readOnly = true)
    public List<DepartmentDTO> getAll(String keyword, Boolean active) {
        String normalized = keyword == null || keyword.isBlank()
                ? null : keyword.trim().toLowerCase(java.util.Locale.ROOT);
        return departmentRepository.findAll().stream()
                .filter(department -> active == null || active.equals(department.getActive()))
                .filter(department -> normalized == null
                        || department.getDepartmentCode().toLowerCase(java.util.Locale.ROOT).contains(normalized)
                        || department.getDepartmentName().toLowerCase(java.util.Locale.ROOT).contains(normalized))
                .map(this::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public DepartmentDTO getById(Long id) {
        return toDTO(findById(id));
    }

    @Transactional
    public DepartmentDTO create(DepartmentRequest request) {
        String code = request.getDepartmentCode().trim();
        String name = request.getDepartmentName().trim();
        if (departmentRepository.existsByDepartmentCodeIgnoreCase(code)) {
            throw new BusinessException("Mã bộ phận đã tồn tại");
        }
        if (departmentRepository.existsByDepartmentNameIgnoreCase(name)) {
            throw new BusinessException("Tên bộ phận đã tồn tại");
        }
        Department department = Department.builder()
                .departmentCode(code)
                .departmentName(name)
                .description(request.getDescription())
                .manager(resolveManager(request.getManagerId()))
                .active(true)
                .build();
        return toDTO(departmentRepository.save(department));
    }

    @Transactional
    public DepartmentDTO update(Long id, DepartmentRequest request) {
        Department department = findById(id);
        String code = request.getDepartmentCode().trim();
        String name = request.getDepartmentName().trim();
        if (departmentRepository.existsByDepartmentCodeIgnoreCaseAndIdNot(code, id)) {
            throw new BusinessException("Mã bộ phận đã tồn tại");
        }
        if (departmentRepository.existsByDepartmentNameIgnoreCaseAndIdNot(name, id)) {
            throw new BusinessException("Tên bộ phận đã tồn tại");
        }
        department.setDepartmentCode(code);
        department.setDepartmentName(name);
        department.setDescription(request.getDescription());
        department.setManager(resolveManager(request.getManagerId()));
        return toDTO(departmentRepository.save(department));
    }

    @Transactional
    public DepartmentDTO setActive(Long id, boolean active) {
        Department department = findById(id);
        department.setActive(active);
        return toDTO(departmentRepository.save(department));
    }

    @Transactional
    public void delete(Long id) {
        Department department = findById(id);
        long employeeCount = userRepository.findAll().stream()
                .filter(user -> department.getDepartmentName().equalsIgnoreCase(normalize(user.getDepartment())))
                .count();
        if (employeeCount > 0) {
            throw new BusinessException("Không thể xóa bộ phận đang có nhân sự");
        }
        if (taskRepository.findAll().stream()
                .anyMatch(task -> department.getDepartmentName().equalsIgnoreCase(normalize(task.getDepartment())))) {
            throw new BusinessException("Không thể xóa bộ phận đang được sử dụng bởi công việc");
        }
        departmentRepository.delete(department);
    }

    private Department findById(Long id) {
        return departmentRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy bộ phận"));
    }

    private User resolveManager(Long managerId) {
        if (managerId == null) return null;
        return userRepository.findById(managerId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy người phụ trách"));
    }

    private DepartmentDTO toDTO(Department department) {
        DepartmentDTO dto = new DepartmentDTO();
        dto.setId(department.getId());
        dto.setDepartmentCode(department.getDepartmentCode());
        dto.setDepartmentName(department.getDepartmentName());
        dto.setDescription(department.getDescription());
        dto.setActive(department.getActive());
        dto.setCreatedAt(department.getCreatedAt());
        dto.setUpdatedAt(department.getUpdatedAt());
        if (department.getManager() != null) {
            dto.setManagerId(department.getManager().getId());
            dto.setManagerName(department.getManager().getFullName());
        }
        dto.setEmployeeCount(userRepository.findAll().stream()
                .filter(user -> !Boolean.TRUE.equals(user.getDeleted()))
                .filter(user -> department.getDepartmentName().equalsIgnoreCase(normalize(user.getDepartment())))
                .count());
        return dto;
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim();
    }
}
