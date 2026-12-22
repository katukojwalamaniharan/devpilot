package com.maniharanchary.devpilot.stats;

import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.maniharanchary.devpilot.auth.AppUserRepository;

/**
 * Public, read-only stats for the landing UI.
 * Returns only an aggregate count — no personal data.
 */
@RestController
public class StatsController {

    private final AppUserRepository appUserRepository;

    public StatsController(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @GetMapping("/api/stats/users")
    public ResponseEntity<Map<String, Long>> userCount() {
        long users = appUserRepository.count();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(300, TimeUnit.SECONDS).cachePublic())
                .body(Map.of("users", users));
    }
}
