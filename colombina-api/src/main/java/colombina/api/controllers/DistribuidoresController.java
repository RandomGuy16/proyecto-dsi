package colombina.api.controllers;

import org.springframework.web.bind.annotation.RestController;

import colombina.api.dto.HelloWorldResponse;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;

@RestController
@RequestMapping("/distribuidores")
public class DistribuidoresController {


    public DistribuidoresController() {}

    @GetMapping("")
    public ResponseEntity<HelloWorldResponse> hola() {
        return ResponseEntity.ok(new HelloWorldResponse("hello world"));
    }
}

