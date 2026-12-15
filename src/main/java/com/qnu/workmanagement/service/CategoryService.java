package com.qnu.workmanagement.service;

import com.qnu.workmanagement.dto.request.CategoryRequest;
import com.qnu.workmanagement.dto.response.CategoryDTO;
import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Category;
import com.qnu.workmanagement.repository.CategoryRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final TaskRepository taskRepository;
    private final ModelMapper modelMapper;

    @Transactional(readOnly = true)
    public List<CategoryDTO> getAll(String keyword, Boolean active) {
        String normalizedKeyword = keyword == null || keyword.isBlank()
                ? null : keyword.trim().toLowerCase(java.util.Locale.ROOT);
        return categoryRepository.findAll().stream()
                .filter(category -> active == null || active.equals(category.getActive()))
                .filter(category -> normalizedKeyword == null
                        || category.getName().toLowerCase(java.util.Locale.ROOT).contains(normalizedKeyword)
                        || categoryCode(category).toLowerCase(java.util.Locale.ROOT).contains(normalizedKeyword))
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CategoryDTO getById(Long id) {
        return toDTO(findById(id));
    }

    @Transactional
    public CategoryDTO create(CategoryRequest request) {
        String name = request.getName().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new BusinessException("Danh mục đã tồn tại");
        }
        String code = normalizeCode(request.getCode(), name);
        if (categoryRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException("Mã danh mục đã tồn tại");
        }

        Category category = Category.builder()
                .name(name)
                .code(code)
                .description(request.getDescription())
                .color(request.getColor())
                .defaultTaskType(request.getDefaultTaskType())
                .defaultDepartment(normalizeOptional(request.getDefaultDepartment()))
                .build();

        return toDTO(categoryRepository.save(category));
    }

    @Transactional
    public CategoryDTO update(Long id, CategoryRequest request) {
        Category category = findById(id);
        String name = request.getName().trim();
        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new BusinessException("Danh mục đã tồn tại");
        }
        String code = normalizeCode(request.getCode(), name);
        if (categoryRepository.existsByCodeIgnoreCaseAndIdNot(code, id)) {
            throw new BusinessException("Mã danh mục đã tồn tại");
        }
        category.setName(name);
        category.setCode(code);
        category.setDescription(request.getDescription());
        category.setColor(request.getColor());
        category.setDefaultTaskType(request.getDefaultTaskType());
        category.setDefaultDepartment(normalizeOptional(request.getDefaultDepartment()));
        return toDTO(categoryRepository.save(category));
    }

    @Transactional
    public CategoryDTO setActive(Long id, boolean active) {
        Category category = findById(id);
        category.setActive(active);
        return toDTO(categoryRepository.save(category));
    }

    @Transactional
    public void delete(Long id) {
        Category category = findById(id);
        if (taskRepository.countByCategoryId(id) > 0) {
            throw new BusinessException("Không thể xóa danh mục đang được sử dụng bởi công việc");
        }
        categoryRepository.delete(category);
    }

    private Category findById(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục"));
    }

    private CategoryDTO toDTO(Category category) {
        CategoryDTO dto = modelMapper.map(category, CategoryDTO.class);
        dto.setCode(categoryCode(category));
        dto.setTaskCount(taskRepository.countByCategoryId(category.getId()));
        return dto;
    }

    private String categoryCode(Category category) {
        return category.getCode() == null || category.getCode().isBlank()
                ? String.format(java.util.Locale.ROOT, "CAT-%05d", category.getId())
                : category.getCode();
    }

    private String normalizeCode(String code, String name) {
        if (code != null && !code.trim().isEmpty()) {
            return code.trim();
        }
        String generated = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^A-Za-z0-9]+", "-")
                .replaceAll("^-|-$", "")
                .toUpperCase(java.util.Locale.ROOT);
        return generated.isEmpty() ? "CATEGORY-" + System.currentTimeMillis() : generated;
    }

    private String normalizeOptional(String value) {
        return value == null || value.trim().isEmpty() ? null : value.trim();
    }
}
