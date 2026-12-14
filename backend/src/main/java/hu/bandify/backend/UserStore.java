package hu.bandify.backend;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/** Felhasználók tárolása egy users.json fájlban (adatbázis nélkül). */
@Component
final class UserStore {

    static final Path FILE = Path.of("data", "users.json");
    private static final TypeReference<List<User>> USER_LIST = new TypeReference<>() {
    };

    record User(String id, String email, String passwordHash, String accountType,
                String displayName, String createdAt) {
    }

    private final ObjectMapper mapper;
    private final Object lock = new Object();

    UserStore(ObjectMapper mapper) {
        this.mapper = mapper;
        synchronized (lock) {
            if (!Files.exists(FILE)) {
                write(List.of(
                        new User("demo-band", "zenekar@demo.hu", Passwords.hash("demo1234"),
                                "band", "Demo Zenekar", Instant.now().toString()),
                        new User("demo-org", "kereso@demo.hu", Passwords.hash("demo1234"),
                                "organizer", "Demo Szervező", Instant.now().toString())));
            }
        }
    }

    List<User> all() {
        synchronized (lock) {
            return read();
        }
    }

    void add(User user) {
        synchronized (lock) {
            List<User> users = new ArrayList<>(read());
            users.add(user);
            write(users);
        }
    }

    private List<User> read() {
        try {
            return Files.exists(FILE)
                    ? mapper.readValue(Files.readString(FILE, StandardCharsets.UTF_8), USER_LIST)
                    : List.of();
        } catch (IOException e) {
            throw new IllegalStateException("A felhasználók nem olvashatók.", e);
        }
    }

    private void write(List<User> users) {
        try {
            Files.createDirectories(FILE.getParent());
            Files.writeString(FILE, mapper.writerWithDefaultPrettyPrinter().writeValueAsString(users),
                    StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException("A felhasználók nem menthetők.", e);
        }
    }
}
