package com.maniharanchary.devpilot.repo;

public class DuplicateRepoException extends RuntimeException{
    public DuplicateRepoException(String gitHubUrl){
        super("Github Repo already exists!"+gitHubUrl);
    }
}
