package vn.duet.identity;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class IdentityService {
    record Account(UUID id, String email, String displayName) {}
    record Credential(UUID id, String passwordHash) {}

    private final JdbcClient db;
    private final BCryptPasswordEncoder passwords;
    private final String dummyHash;

    IdentityService(JdbcClient db, BCryptPasswordEncoder passwords) {
        this.db = db;
        this.passwords = passwords;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    Account register(String email, String name, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu vượt quá 72 byte.");
        }
        var id = UUID.randomUUID();
        db.sql("INSERT INTO accounts VALUES (?, ?, ?, ?)")
            .params(id, normalize(email), name.strip(), passwords.encode(password)).update();
        return account(id);
    }

    Account login(String email, String password) {
        var credential = db.sql("SELECT id, password_hash FROM accounts WHERE email = ?")
            .param(normalize(email)).query(Credential.class).optional();
        var hash = credential.map(Credential::passwordHash).orElse(dummyHash);
        if (password.getBytes(StandardCharsets.UTF_8).length > 72
                || !passwords.matches(password, hash) || credential.isEmpty() || credential.get().passwordHash() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không đúng.");
        }
        return account(credential.orElseThrow().id());
    }

    @Transactional
    Account social(String provider, String subject, String name) {
        var id = UUID.nameUUIDFromBytes((provider + ":" + subject).getBytes(StandardCharsets.UTF_8));
        db.sql("INSERT INTO accounts (id, display_name) VALUES (?, ?) ON CONFLICT (id) DO NOTHING")
            .params(id, name == null || name.isBlank() ? provider + " user" : name).update();
        db.sql("INSERT INTO identities VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
            .params(provider, subject, id).update();
        return account(id);
    }

    Account account(UUID id) {
        return db.sql("SELECT id, email, display_name FROM accounts WHERE id = ?")
            .param(id).query(Account.class).single();
    }

    private String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
