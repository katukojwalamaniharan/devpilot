package com.maniharanchary.devpilot.repo;

import org.springframework.stereotype.Service;

import java.util.List;
@Service
public class GitHubRepoService {
    private final GitHubRepoRepository repository;

    public GitHubRepoService(GitHubRepoRepository repository) {
        this.repository = repository;
    }

    public GitHubRepo addRepo(String gitHubRepo){
        String trimmedUrl = gitHubRepo.trim();
        if(repository.existsByGithubUrl(trimmedUrl)){
            throw new DuplicateRepoException(trimmedUrl);
        }
        return repository.save(new GitHubRepo(trimmedUrl));
    }

    public List<GitHubRepo> listRepos(){
        return repository.findAll();
    }


}
