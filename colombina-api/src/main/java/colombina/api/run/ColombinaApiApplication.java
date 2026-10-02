package colombina.api.run;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = "colombina.api")
public class ColombinaApiApplication {

    public static void main(String[] args) {
        SpringApplication.run(ColombinaApiApplication.class, args);
    }

}
