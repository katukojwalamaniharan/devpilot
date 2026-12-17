package com.maniharanchary.devpilot.auth;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AppUserService appUserService;

    public AuthController(AppUserService appUserService) {
        this.appUserService = appUserService;
    }

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal OAuth2User oauthUser, CsrfToken csrfToken) {
        csrfToken.getToken();

        AppUser user = appUserService.syncCurrentUser(oauthUser);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", user.getId());
        response.put("githubId", user.getGithubId());
        response.put("login", user.getLogin());
        response.put("name", user.getName());
        response.put("avatarUrl", user.getAvatarUrl());
        response.put("profileUrl", user.getProfileUrl());
        return response;
    }
}