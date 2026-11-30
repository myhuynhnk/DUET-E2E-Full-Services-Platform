package vn.duet.identity;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
class IdentityController {
    record Registration(@NotBlank @Email @Size(max=254) String email,
                        @NotBlank @Size(max=80) String name, @NotBlank @Size(min=8,max=72) String password) {}
    record Login(@NotBlank @Email @Size(max=254) String email, @NotBlank @Size(max=72) String password) {}
    record ClientConfig(String csrfToken, String csrfHeader, boolean googleEnabled, boolean zaloEnabled, boolean facebookEnabled) {}

    private final IdentityService identities;
    private final ObjectProvider<ClientRegistrationRepository> providers;

    private final ZaloClient zalo;

    IdentityController(IdentityService identities, ObjectProvider<ClientRegistrationRepository> providers,
                       ZaloClient zalo) {
        this.identities = identities;
        this.providers = providers;
        this.zalo = zalo;
    }

    @GetMapping("/config")
    ClientConfig config(CsrfToken token) {
        var registrations = providers.getIfAvailable();
        return new ClientConfig(token.getToken(), token.getHeaderName(),
            registrations != null && registrations.findByRegistrationId("google") != null, zalo.enabled(),
            registrations != null && registrations.findByRegistrationId("facebook") != null);
    }

    @PostMapping("/register")
    IdentityService.Account register(@Valid @RequestBody Registration form, HttpServletRequest request) {
        return startSession(identities.register(form.email(), form.name(), form.password()), request);
    }

    @PostMapping("/login")
    IdentityService.Account login(@Valid @RequestBody Login form, HttpServletRequest request) {
        return startSession(identities.login(form.email(), form.password()), request);
    }

    @GetMapping("/me")
    IdentityService.Account me(HttpServletRequest request) {
        return identities.account(AccountSession.require(request));
    }

    private IdentityService.Account startSession(IdentityService.Account account, HttpServletRequest request) {
        request.getSession();
        request.changeSessionId();
        request.getSession().setAttribute(AccountSession.KEY, account.id());
        return account;
    }
}
