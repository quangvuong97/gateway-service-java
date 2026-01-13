package com.getx.gateway.common.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DefaultOAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.server.resource.introspection.BadOpaqueTokenException;
import org.springframework.security.oauth2.server.resource.introspection.ReactiveOpaqueTokenIntrospector;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;

import reactor.core.publisher.Mono;
import reactor.util.retry.Retry;

import java.time.Duration;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;

import com.fasterxml.jackson.databind.ObjectMapper;

@Component
public class CustomReactiveOpaqueTokenIntrospector implements ReactiveOpaqueTokenIntrospector {
  private final WebClient webClient;

  private final ObjectMapper objectMapper = new ObjectMapper();

  public CustomReactiveOpaqueTokenIntrospector(
      WebClient.Builder webClientBuilder,
      @Value("${spring.security.oauth2.resourceserver.opaquetoken.internal-client-id}") String internalClientId,
      @Value("${spring.security.oauth2.resourceserver.opaquetoken.internal-client-secret}") String internalClientSecret,
      @Value("${spring.security.oauth2.resourceserver.opaquetoken.introspection-uri}") String introspectionUri) {
    if (introspectionUri == null || internalClientId == null || internalClientSecret == null) {
      throw new IllegalArgumentException("Introspection URI, client ID, and client secret must not be null");
    }
    this.webClient = webClientBuilder
        .baseUrl(introspectionUri)
        .defaultHeaders(headers -> {
          headers.setBasicAuth(internalClientId, internalClientSecret);
          headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        })
        .build();
  }

  @Override
  public Mono<OAuth2AuthenticatedPrincipal> introspect(String token) {
    if (token == null || token.isEmpty()) {
      return Mono.error(new BadOpaqueTokenException("Token is null or empty"));
    }
    return this.webClient.post()
        .body(BodyInserters.fromFormData("token", token))
        .retrieve()
        .onStatus(httpStatus -> httpStatus.isError(), response -> response.bodyToMono(String.class)
            .flatMap(errorBody -> {
              return Mono.error(new OAuth2AuthenticationException(
                  new OAuth2Error("invalid_token", errorBody,
                      "status:" + response.statusCode().value())));
            }))
        .bodyToMono(String.class)

        .flatMap(response -> {
          try {
            @SuppressWarnings("unchecked")
            Map<String, Object> claims = objectMapper.readValue(response, Map.class);
            return Mono.just(convert(claims));
          } catch (Exception e) {
            return Mono.error(new BadOpaqueTokenException("Invalid token", e));
          }
        })
        .timeout(Duration.ofSeconds(5))
        .retryWhen(
            Retry.backoff(3, Duration.ofMillis(100))
                .filter(err -> {
                  if (err instanceof org.springframework.web.reactive.function.client.WebClientResponseException wce) {
                    return wce.getStatusCode().is5xxServerError();
                  }
                  // retry cho lỗi mạng
                  return (err instanceof java.io.IOException);
                }));
  }

  @SuppressWarnings("unchecked")
  private OAuth2AuthenticatedPrincipal convert(Map<String, Object> claims) {

    Map<String, Object> data = (Map<String, Object>) claims.get("data");
    if (data == null) {
      throw new BadOpaqueTokenException("Invalid token response: missing data field");
    }

    AuthContext authContext = AuthContext.fromMap(data);

    Collection<GrantedAuthority> grantedAuthorities = authContext.getAuthorities().stream()
        .map(SimpleGrantedAuthority::new)
        .collect(Collectors.toList());

    return new DefaultOAuth2AuthenticatedPrincipal(Map.of("authContext", authContext), grantedAuthorities);
  }
}