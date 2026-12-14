package hu.bandify.backend;

import java.util.Map;

/** API hiba, amelynek a JSON teste megegyezik a frontend által várt formátummal. */
final class ApiException extends RuntimeException {

    private final int status;
    private final String error;
    private final Map<String, String> fieldErrors;

    private ApiException(int status, String message, String error, Map<String, String> fieldErrors) {
        super(message);
        this.status = status;
        this.error = error;
        this.fieldErrors = fieldErrors;
    }

    static ApiException validation(Map<String, String> fieldErrors) {
        return new ApiException(400, "Ellenőrizd az adatokat.", "validation", Map.copyOf(fieldErrors));
    }

    static ApiException emailTaken() {
        return new ApiException(409, "Ez az e-mail cím már regisztrálva van.", "email_taken",
                Map.of("email", "Ez az e-mail cím már regisztrálva van."));
    }

    static ApiException invalidCredentials() {
        return new ApiException(401, "Hibás e-mail cím vagy jelszó.", "invalid_credentials", null);
    }

    static ApiException unauthorized() {
        return new ApiException(401, "Nem vagy bejelentkezve, vagy lejárt a munkamenet.", "unauthorized", null);
    }

    int status() {
        return status;
    }

    String error() {
        return error;
    }

    Map<String, String> fieldErrors() {
        return fieldErrors;
    }
}
