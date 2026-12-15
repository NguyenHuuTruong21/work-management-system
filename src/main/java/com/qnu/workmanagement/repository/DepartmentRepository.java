package com.qnu.workmanagement.repository;

import com.qnu.workmanagement.model.entity.Department;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DepartmentRepository extends JpaRepository<Department, Long> {
    boolean existsByDepartmentCodeIgnoreCase(String departmentCode);
    boolean existsByDepartmentCodeIgnoreCaseAndIdNot(String departmentCode, Long id);
    boolean existsByDepartmentNameIgnoreCase(String departmentName);
    boolean existsByDepartmentNameIgnoreCaseAndIdNot(String departmentName, Long id);
    List<Department> findByActiveTrueOrderByDepartmentNameAsc();
}
