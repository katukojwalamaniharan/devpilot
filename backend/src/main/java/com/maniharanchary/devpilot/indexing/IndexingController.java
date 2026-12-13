package com.maniharanchary.devpilot.indexing;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/repos")
@CrossOrigin(origins = "http://localhost:5173")
public class IndexingController {

    private final IndexingService indexingService;

    public IndexingController(IndexingService indexingService) {
        this.indexingService = indexingService;
    }

    @PostMapping("/{id}/index")
    public IndexingService.IndexResult indexRepo(@PathVariable Long id) {
        return indexingService.indexRepo(id);
    }
}