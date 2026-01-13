package com.getx.gateway.common.config;

import lombok.RequiredArgsConstructor;
import reactor.core.publisher.Mono;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.PathContainer;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.SecurityWebFiltersOrder;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.server.resource.introspection.ReactiveOpaqueTokenIntrospector;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.util.pattern.PathPatternParser;

import com.getx.gateway.common.config.SecurityProperties.PermitPattern;

@Configuration
@EnableWebFluxSecurity
@RequiredArgsConstructor
public class SecurityConfig {

  private final SecurityProperties securityProperties;
  private final ReactiveOpaqueTokenIntrospector introspector;
  private static final PathPatternParser pathPatternParser = new PathPatternParser();

  @SuppressWarnings({ "null" })
  @Bean
  public SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity http) {
    List<PermitPattern> permitPatterns = securityProperties.getOauth2().getPermitPatterns();
    permitPatterns = securityProperties.getOauth2().getPermitPatterns();

    permitPatterns.forEach(pattern -> {
      if (pattern.getMethod() != null && !pattern.getMethod().isEmpty()) {
        http.authorizeExchange(exchange -> exchange
            .pathMatchers(pattern.getMethod(), pattern.getPattern())
            .permitAll());
      } else {
        http.authorizeExchange(exchange -> exchange
            .pathMatchers(pattern.getPattern())
            .permitAll());
      }
    });

    List<String> listRemoveContenTypeHeader = permitPatterns.stream()
        .map(PermitPattern::getPattern)
        .filter(pattern -> pattern.contains("/api/"))
        .map(pattern -> pattern.startsWith("/") ? pattern : "/" + pattern)
        .toList();

    http.addFilterBefore((exchange, chain) -> {
      String requestPath = exchange.getRequest().getPath().value();
      boolean shouldRemoveHeaders = listRemoveContenTypeHeader.stream()
          .map(pathPatternParser::parse)
          .anyMatch(pattern -> pattern.matches(PathContainer.parsePath(requestPath)));
      if (shouldRemoveHeaders) {
        ServerHttpResponse response = exchange.getResponse();
        response.beforeCommit(() -> {
          response.getHeaders().remove("X-Content-Type-Options");
          return Mono.empty();
        });
      }
      return chain.filter(exchange);
    }, SecurityWebFiltersOrder.LAST);

    http.authorizeExchange(exchange -> exchange
        .pathMatchers("/actuator/**").permitAll()
        .anyExchange().authenticated())
        .csrf(ServerHttpSecurity.CsrfSpec::disable)
        .oauth2ResourceServer(oauth2 -> oauth2
            .authenticationFailureHandler((webFilterExchange, ex) -> {
              ServerWebExchange exchange = webFilterExchange.getExchange();
              HttpStatus status = HttpStatus.UNAUTHORIZED;
              String errorBody = "{\"message\":\"Unauthorized\",\"error\":\"Unauthorized\",\"statusCode\":401}";

              if (ex instanceof OAuth2AuthenticationException) {
                OAuth2Error error = ((OAuth2AuthenticationException) ex).getError();
                if (error != null) {
                  errorBody = error.getDescription();
                  if (error.getUri() != null && error.getUri().startsWith("status:")) {
                    int statusCode = Integer.parseInt(error.getUri().substring(7));
                    status = HttpStatus.valueOf(statusCode);
                  }
                }
              }

              exchange.getResponse().setStatusCode(status);
              exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);

              return exchange.getResponse().writeWith(
                  Mono.just(exchange.getResponse().bufferFactory()
                      .wrap(errorBody.getBytes())));
            }).opaqueToken(opaque -> opaque.introspector(introspector)));

    return http.build();
  }
}