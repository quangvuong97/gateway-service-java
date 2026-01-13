package com.getx.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

import com.getx.gateway.common.exception.GlobalUncaughtExceptionHandler;

@SpringBootApplication
@EnableFeignClients
public class GatewayServiceApplication {

  public static void main(String[] args) {
    Thread.setDefaultUncaughtExceptionHandler(new GlobalUncaughtExceptionHandler());

    SpringApplication.run(GatewayServiceApplication.class, args);
  }
}
