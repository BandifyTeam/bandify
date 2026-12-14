package hu.bandify.backend;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Hibák válasza: { message, error, fieldErrors }. */
@RestControllerAdvice
final class GlobalExceptionHandler {

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Map<String, Object>> handleApi(ApiException e) {
        return response(e.status(), e.getMessage(), e.error(), e.fieldErrors());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String, Object>> handleBadJson(HttpMessageNotReadableException e) {
        return response(400, "Érvénytelen JSON.", "validation", null);
    }

    private static ResponseEntity<Map<String, Object>> response(int status, String message, String error,
                                                                 Map<String, String> fieldErrors) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", message);
        if (error != null) {
            body.put("error", error);
        }
        if (fieldErrors != null && !fieldErrors.isEmpty()) {
            body.put("fieldErrors", fieldErrors);
        }
        return ResponseEntity.status(status).body(body);
    }
}
