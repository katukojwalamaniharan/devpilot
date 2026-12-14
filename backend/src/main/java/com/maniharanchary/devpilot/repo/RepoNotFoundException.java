package com.maniharanchary.devpilot.repo;

public class RepoNotFoundException extends RuntimeException {

    public RepoNotFoundException(Long repoId) {
        super("Repository not found: " + repoId);
    }
}