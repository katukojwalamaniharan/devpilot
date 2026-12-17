package com.maniharanchary.devpilot.auth;

import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppUserService {

    private final AppUserRepository appUserRepository;

    public AppUserService(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @Transactional
    public AppUser syncCurrentUser(OAuth2User oauthUser) {
        Long githubId = ((Number) oauthUser.getAttribute("id")).longValue();
        String login = oauthUser.getAttribute("login");
        String name = oauthUser.getAttribute("name");
        String avatarUrl = oauthUser.getAttribute("avatar_url");
        String profileUrl = oauthUser.getAttribute("html_url");

        return appUserRepository.findByGithubId(githubId)
                .map(existingUser -> {
                    existingUser.updateProfile(login, name, avatarUrl, profileUrl);
                    return appUserRepository.save(existingUser);
                })
                .orElseGet(() -> appUserRepository.save(
                        new AppUser(githubId, login, name, avatarUrl, profileUrl)));
    }
}