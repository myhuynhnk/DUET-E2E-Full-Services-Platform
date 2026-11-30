package vn.duet;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class DuetApplication {
    public static void main(String[] args) {
        SpringApplication.run(DuetApplication.class, args);
    }
}
