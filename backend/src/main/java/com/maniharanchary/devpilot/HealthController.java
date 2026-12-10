package com.maniharanchary.devpilot;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;
import org.springframework.web.bind.annotation.CrossOrigin;
@CrossOrigin(origins = "http://localhost:5173")
@RestController
//means this class answer for the web requests and return the data as JSON not web fomat
public class HealthController {
    @GetMapping("/api/health")
    public Map<String,String> health(){
        return Map.of("status","up");
    }
}
