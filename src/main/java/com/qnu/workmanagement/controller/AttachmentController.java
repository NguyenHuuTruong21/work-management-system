package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.dto.response.AttachmentDTO;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.model.enums.AttachmentType;
import com.qnu.workmanagement.service.AttachmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AttachmentController {

    private final AttachmentService attachmentService;

    @GetMapping("/tasks/{taskId}/attachments")
    public ResponseEntity<ApiResponse<List<AttachmentDTO>>> getByTask(@PathVariable Long taskId,
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                attachmentService.getByTask(taskId, userId, Role.valueOf(role))));
    }

    @GetMapping("/tasks/{taskId}/comment-images")
    public ResponseEntity<ApiResponse<List<AttachmentDTO>>> getCommentImages(
            @PathVariable Long taskId,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                attachmentService.getCommentImagesByTask(taskId, userId, Role.valueOf(role))));
    }

    @GetMapping("/tasks/{taskId}/comments/{commentId}/attachments")
    public ResponseEntity<ApiResponse<List<AttachmentDTO>>> getByComment(
            @PathVariable Long taskId,
            @PathVariable Long commentId,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                attachmentService.getByComment(taskId, commentId, userId, Role.valueOf(role))));
    }

    @PostMapping("/tasks/{taskId}/attachments")
    public ResponseEntity<ApiResponse<AttachmentDTO>> upload(
            @PathVariable Long taskId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "attachmentType", defaultValue = "OTHER") AttachmentType attachmentType,
            @RequestParam(value = "note", required = false) String note,
            @RequestParam(value = "outputVersion", required = false) String outputVersion,
            @RequestParam(value = "commentId", required = false) Long commentId,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(
                        attachmentService.upload(taskId, file, attachmentType, note, outputVersion, commentId,
                                userId, Role.valueOf(role))));
    }

    @DeleteMapping("/attachments/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        attachmentService.delete(id, userId, Role.valueOf(role));
        return ResponseEntity.noContent().build();
    }
}
