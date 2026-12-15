package com.qnu.workmanagement.service;

import com.qnu.workmanagement.exception.BusinessException;
import com.qnu.workmanagement.model.entity.Category;
import com.qnu.workmanagement.repository.CategoryRepository;
import com.qnu.workmanagement.repository.TaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock private CategoryRepository categoryRepository;
    @Mock private TaskRepository taskRepository;

    private CategoryService categoryService;

    @BeforeEach
    void setUp() {
        categoryService = new CategoryService(categoryRepository, taskRepository, new ModelMapper());
    }

    @Test
    void searchesByGeneratedCategoryCodeAndFiltersByActiveState() {
        Category matching = Category.builder().id(12L).name("Operations").active(true).build();
        Category inactive = Category.builder().id(13L).name("Other").active(false).build();
        when(categoryRepository.findAll()).thenReturn(List.of(matching, inactive));
        when(taskRepository.countByCategoryId(12L)).thenReturn(3L);

        var result = categoryService.getAll("cat-00012", true);

        assertEquals(1, result.size());
        assertEquals("CAT-00012", result.getFirst().getCode());
        assertEquals(3L, result.getFirst().getTaskCount());
    }

    @Test
    void refusesToDeleteCategoryUsedByTasks() {
        Category category = Category.builder().id(7L).name("Support").active(true).build();
        when(categoryRepository.findById(7L)).thenReturn(java.util.Optional.of(category));
        when(taskRepository.countByCategoryId(7L)).thenReturn(1L);

        assertThrows(BusinessException.class, () -> categoryService.delete(7L));
        verify(categoryRepository, never()).delete(category);
    }
}
