package com.qnu.workmanagement.controller;

import com.qnu.workmanagement.dto.request.CommentRequest;
import com.qnu.workmanagement.dto.response.ApiResponse;
import com.qnu.workmanagement.dto.response.CommentDTO;
import com.qnu.workmanagement.dto.response.MentionableUserDTO;
import com.qnu.workmanagement.model.enums.Role;
import com.qnu.workmanagement.service.CommentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CommentController {

    private final CommentService commentService;

    @GetMapping("/tasks/{taskId}/mentionable-users")
    public ResponseEntity<ApiResponse<List<MentionableUserDTO>>> searchMentionableUsers(
            @PathVariable Long taskId,
            @RequestParam(required = false) String query,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                commentService.searchMentionableUsers(taskId, userId, Role.valueOf(role), query)));
    }

    @GetMapping("/tasks/{taskId}/comments")
    public ResponseEntity<ApiResponse<List<CommentDTO>>> getByTask(@PathVariable Long taskId,
            @RequestParam(required = false) String search,
            @RequestAttribute("userId") Long userId, @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                commentService.getByTask(taskId, userId, Role.valueOf(role), search)));
    }

    @PostMapping("/tasks/{taskId}/comments")
    public ResponseEntity<ApiResponse<CommentDTO>> create(
            @PathVariable Long taskId,
            @Valid @RequestBody CommentRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(commentService.create(taskId, request, userId, Role.valueOf(role))));
    }

    @PutMapping("/comments/{id}")
    public ResponseEntity<ApiResponse<CommentDTO>> update(
            @PathVariable Long id,
            @Valid @RequestBody CommentRequest request,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(commentService.update(id, request, userId, Role.valueOf(role))));
    }

    @DeleteMapping("/comments/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        commentService.delete(id, userId, Role.valueOf(role));
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/comments/{id}/pin")
    public ResponseEntity<ApiResponse<CommentDTO>> pin(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                commentService.pin(id, userId, Role.valueOf(role))));
    }

    @DeleteMapping("/comments/{id}/pin")
    public ResponseEntity<ApiResponse<CommentDTO>> unpin(
            @PathVariable Long id,
            @RequestAttribute("userId") Long userId,
            @RequestAttribute("role") String role) {
        return ResponseEntity.ok(ApiResponse.success(
                commentService.unpin(id, userId, Role.valueOf(role))));
    }
}
