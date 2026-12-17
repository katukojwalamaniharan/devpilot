package com.maniharanchary.devpilot.auth;

import java.util.Map;

import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Hands the CSRF token to the frontend.
 *
 * Locally the frontend could read the XSRF-TOKEN cookie, but in
 * production the frontend (Vercel) and backend (Render) are different
 * domains, and a page can only read its own domain's cookies.
 * So the frontend fetches the token from here instead.
 * CORS in SecurityConfig only allows our frontend origin to read it.
 */
@RestController
@RequestMapping("/api/auth")
public class CsrfController {

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("token", token.getToken());
    }
}
