package hu.bandify.backend;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.stereotype.Component;

import tools.jackson.databind.ObjectMapper;

/** Aláírt, lejáró token (HMAC-SHA256) – ugyanaz a formátum, mint a régi Node backendben. */
@Component
final class TokenService {

    private static final Path SECRET_FILE = Path.of("data", ".secret");
    private static final long TOKEN_MS = 7L * 24 * 60 * 60 * 1000;
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_DEC = Base64.getUrlDecoder();

    private record Payload(String sub, long exp) {
    }

    private final ObjectMapper mapper;
    private final byte[] secret;

    TokenService(ObjectMapper mapper) {
        this.mapper = mapper;
        this.secret = loadOrCreateSecret();
    }

    String issue(String userId) {
        String data = B64.encodeToString(mapper.writeValueAsBytes(new Payload(userId, System.currentTimeMillis() + TOKEN_MS)));
        return data + "." + B64.encodeToString(sign(data));
    }

    /** Visszaadja a felhasználó id-t, ha a token érvényes, egyébként null. */
    String verify(String token) {
        if (token == null) {
            return null;
        }
        String[] parts = token.split("\\.", -1);
        if (parts.length != 2) {
            return null;
        }
        try {
            byte[] provided = B64_DEC.decode(parts[1]);
            if (!MessageDigest.isEqual(sign(parts[0]), provided)) {
                return null;
            }
            Payload payload = mapper.readValue(B64_DEC.decode(parts[0]), Payload.class);
            return payload.exp() > System.currentTimeMillis() ? payload.sub() : null;
        } catch (Exception e) {
            return null;
        }
    }

    private byte[] sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("Token aláírása nem sikerült.", e);
        }
    }

    private static byte[] loadOrCreateSecret() {
        try {
            if (Files.exists(SECRET_FILE)) {
                return HexFormat.of().parseHex(Files.readString(SECRET_FILE).trim());
            }
            byte[] generated = new byte[32];
            new SecureRandom().nextBytes(generated);
            Files.createDirectories(SECRET_FILE.getParent());
            Files.writeString(SECRET_FILE, HexFormat.of().formatHex(generated));
            return generated;
        } catch (IOException | IllegalArgumentException e) {
            throw new IllegalStateException("A titkos kulcs nem olvasható.", e);
        }
    }
}
