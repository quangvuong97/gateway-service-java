package com.getx.gateway.common.config;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.function.client.WebClient;

import lombok.RequiredArgsConstructor;

@Configuration
@RequiredArgsConstructor
public class WebClientConfig {

  private final SecurityProperties securityProperties;

  @Bean
  public WebClient.Builder webClientBuilder() {
    String clientId = securityProperties.getOauth2().getResourceserver().getOpaquetoken().getClientId();
    String clientSecret = securityProperties.getOauth2().getResourceserver().getOpaquetoken().getClientSecret();
    String auth = clientId + ":" + clientSecret;
    String basicAuth = "Basic " + Base64.getEncoder().encodeToString(auth.getBytes(StandardCharsets.UTF_8));

    return WebClient.builder()
        .defaultHeader("Authorization", basicAuth);
  }
}
