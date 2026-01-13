package com.getx.gateway.common.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import reactor.core.publisher.Hooks;

import jakarta.annotation.PostConstruct;

@Slf4j
@Configuration
public class ReactorConfig {

  @PostConstruct
  public void init() {
    Hooks.onErrorDropped(e -> log.error("Dropped exception in Reactor: ", e));
  }
}
