package com.qnu.workmanagement.service;

import com.qnu.workmanagement.exception.BusinessException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.UUID;

@Service
public class FileStorageService {

    @Value("${file.upload-dir:uploads}")
    private String uploadDir;

    public String store(MultipartFile file, String subDir) {
        try {
            Path rootPath = Paths.get(uploadDir, subDir);
            Files.createDirectories(rootPath);

            String originalName = file.getOriginalFilename();
            String ext = originalName != null && originalName.contains(".")
                    ? originalName.substring(originalName.lastIndexOf("."))
                    : "";
            String fileName = UUID.randomUUID() + ext;

            Path target = rootPath.resolve(fileName);
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);

            return "/" + uploadDir + "/" + subDir + "/" + fileName;
        } catch (IOException e) {
            throw new BusinessException("Không thể lưu file: " + e.getMessage());
        }
    }

    public String copy(String fileUrl, String subDir) {
        try {
            String relativePath = fileUrl.startsWith("/") ? fileUrl.substring(1) : fileUrl;
            Path source = Paths.get(relativePath);
            if (!Files.isRegularFile(source)) {
                throw new BusinessException("Không tìm thấy file nguồn để sao chép");
            }

            Path rootPath = Paths.get(uploadDir, subDir);
            Files.createDirectories(rootPath);
            String originalName = source.getFileName().toString();
            String ext = originalName.contains(".")
                    ? originalName.substring(originalName.lastIndexOf("."))
                    : "";
            String fileName = UUID.randomUUID() + ext;
            Path target = rootPath.resolve(fileName);
            Files.copy(source, target, StandardCopyOption.REPLACE_EXISTING);
            return "/" + uploadDir + "/" + subDir + "/" + fileName;
        } catch (IOException e) {
            throw new BusinessException("Không thể sao chép file: " + e.getMessage());
        }
    }

    public void delete(String fileUrl) {
        try {
            String relativePath = fileUrl.startsWith("/") ? fileUrl.substring(1) : fileUrl;
            Path path = Paths.get(relativePath);
            Files.deleteIfExists(path);
        } catch (IOException e) {
            throw new BusinessException("Không thể xóa file: " + e.getMessage());
        }
    }
}
