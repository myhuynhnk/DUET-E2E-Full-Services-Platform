package vn.duet.identity;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class AccountSession {
    static final String KEY = "accountId";

    private AccountSession() {}

    public static UUID require(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null && session.getAttribute(KEY) instanceof UUID id) {
            return id;
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Hãy đăng nhập.");
    }
}
