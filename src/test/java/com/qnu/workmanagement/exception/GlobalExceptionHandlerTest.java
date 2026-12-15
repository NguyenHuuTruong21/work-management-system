package com.qnu.workmanagement.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void doesNotCreateAnErrorResponseWhenClientDisconnects() {
        Exception exception = new RuntimeException(
                "Could not write response",
                new AsyncRequestNotUsableException("Response not usable"));

        assertNull(handler.handleException(exception));
    }

    @Test
    void keepsReturningInternalServerErrorForUnexpectedExceptions() {
        var response = handler.handleException(new RuntimeException("Unexpected failure"));

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }
}
