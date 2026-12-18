package com.personalaios;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class PersonalAiOsApplication {

    public static void main(String[] args) {
        SpringApplication.run(PersonalAiOsApplication.class, args);
    }
}
