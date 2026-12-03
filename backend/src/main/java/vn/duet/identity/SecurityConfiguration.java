package vn.duet.identity;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfiguration {
    @Bean
    BCryptPasswordEncoder passwords() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, IdentityService identities,
                                    ObjectProvider<ClientRegistrationRepository> clients) throws Exception {
        http.authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
        http.csrf(csrf -> csrf.ignoringRequestMatchers("/api/live/internal/**"));
        http.logout(logout -> logout.logoutSuccessHandler(
            (request, response, authentication) -> response.setStatus(204)));
        if (clients.getIfAvailable() != null) {
            http.oauth2Login(oauth -> oauth.failureHandler((request, response, exception) -> response.sendRedirect("/?auth_error=oauth"))
              .successHandler((request, response, authentication) -> {
                var token = (OAuth2AuthenticationToken) authentication;
                var provider = token.getAuthorizedClientRegistrationId();
                var user = (OAuth2User) authentication.getPrincipal();
                var subject = user instanceof OidcUser oidc ? oidc.getSubject() : user.getName();
                var account = identities.social(provider, subject, user.getAttribute("name"));
                request.getSession();
                request.changeSessionId();
                request.getSession().setAttribute(AccountSession.KEY, account.id());
                response.sendRedirect("/");
            }));
        }
        return http.build();
    }
}
