package hu.bandify.backend;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

/** A regisztráció, bejelentkezés és a token ellenőrzésének logikája. */
@Service
final class AuthService {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Set<String> TYPES = Set.of("band", "organizer");

    private final UserStore store;
    private final TokenService tokens;

    AuthService(UserStore store, TokenService tokens) {
        this.store = store;
        this.tokens = tokens;
    }

    AuthResponse register(RegisterRequest request) {
        String email = normalize(request.email());
        String password = request.password() == null ? "" : request.password();
        Map<String, String> errors = new LinkedHashMap<>();

        if (!EMAIL.matcher(email).matches()) {
            errors.put("email", "Érvénytelen e-mail cím.");
        }
        if (password.length() < 8) {
            errors.put("password", "A jelszónak legalább 8 karakter hosszúnak kell lennie.");
        }
        if (request.accountType() == null || !TYPES.contains(request.accountType())) {
            errors.put("accountType", "Válassz fióktípust.");
        }
        if (!Boolean.TRUE.equals(request.acceptTerms())) {
            errors.put("acceptTerms", "A regisztrációhoz el kell fogadnod a feltételeket.");
        }
        if (!errors.isEmpty()) {
            throw ApiException.validation(errors);
        }
        if (store.all().stream().anyMatch(u -> u.email().equals(email))) {
            throw ApiException.emailTaken();
        }

        UserStore.User user = new UserStore.User(
                UUID.randomUUID().toString(), email, Passwords.hash(password), request.accountType(),
                email.substring(0, email.indexOf('@')), Instant.now().toString());
        store.add(user);
        return issue(user);
    }

    AuthResponse login(LoginRequest request) {
        String email = normalize(request.email());
        String password = request.password() == null ? "" : request.password();
        UserStore.User user = store.all().stream()
                .filter(u -> u.email().equals(email))
                .findFirst()
                .orElse(null);

        if (user == null || !Passwords.matches(password, user.passwordHash())) {
            throw ApiException.invalidCredentials();
        }
        return issue(user);
    }

    UserDto me(String authorization) {
        String token = authorization != null && authorization.startsWith("Bearer ")
                ? authorization.substring(7)
                : null;
        String userId = tokens.verify(token);
        UserStore.User user = userId == null ? null : store.all().stream()
                .filter(u -> u.id().equals(userId))
                .findFirst()
                .orElse(null);

        if (user == null) {
            throw ApiException.unauthorized();
        }
        return toDto(user);
    }

    private AuthResponse issue(UserStore.User user) {
        return new AuthResponse(tokens.issue(user.id()), toDto(user));
    }

    private static UserDto toDto(UserStore.User user) {
        return new UserDto(user.id(), user.email(), user.accountType(), user.displayName(), null);
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
