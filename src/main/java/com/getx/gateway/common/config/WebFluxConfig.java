package com.getx.gateway.common.config;

import org.springframework.boot.convert.ApplicationConversionService;
import org.springframework.context.annotation.Configuration;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.reactive.config.WebFluxConfigurer;

@Configuration
public class WebFluxConfig implements WebFluxConfigurer {
  @Override
  public void addFormatters(@SuppressWarnings("null") FormatterRegistry registry) {
    ApplicationConversionService.configure(registry);
  }
}
