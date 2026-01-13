package com.getx.gateway.common.filter;

import org.springframework.lang.NonNull;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;

import com.getx.gateway.common.config.SecurityProperties;

import reactor.core.publisher.Mono;

@Slf4j
@Component
@RequiredArgsConstructor
@Order(Ordered.HIGHEST_PRECEDENCE)
public class GlobalRequestFilter implements GlobalFilter {

  private static final String REQUEST_ID_HEADER = "X-Request-ID";
  private static final String REQUEST_START_TIME = "requestStartTime";
  private final SecurityProperties securityProperties;

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    String requestId = UUID.randomUUID().toString();
    exchange.getAttributes().put(REQUEST_START_TIME, System.currentTimeMillis());

    log.info(
        "Incoming Request - ID: {}, Method: {}, Path: {}, Remote Address: {}",
        requestId,
        exchange.getRequest().getMethod(),
        exchange.getRequest().getPath(),
        exchange.getRequest().getRemoteAddress());

    String authHeader = createBasicAuthHeader();

    ServerWebExchange exchangeWithAuth = exchange.mutate()
        .request(new ServerHttpRequestDecorator(exchange.getRequest()) {
          @Override
          @NonNull
          public HttpHeaders getHeaders() {
            HttpHeaders headers = new HttpHeaders();
            headers.putAll(super.getHeaders());
            headers.set(HttpHeaders.AUTHORIZATION, authHeader);
            headers.set(REQUEST_ID_HEADER, requestId);
            return HttpHeaders.readOnlyHttpHeaders(headers);
          }
        })
        .build();

    exchangeWithAuth.getResponse().beforeCommit(() -> {
      exchangeWithAuth.getResponse().getHeaders().set(REQUEST_ID_HEADER, requestId);
      return Mono.empty();
    });

    return chain.filter(exchangeWithAuth)
        .then(Mono.fromRunnable(() -> logResponse(exchangeWithAuth, requestId)));
  }

  private String createBasicAuthHeader() {
    String auth = securityProperties.getOauth2().getResourceserver().getOpaquetoken().getClientId() +
        ":" +
        securityProperties.getOauth2().getResourceserver().getOpaquetoken().getClientSecret();
    return "Basic " + Base64.getEncoder().encodeToString(auth.getBytes(StandardCharsets.UTF_8));
  }

  private void logResponse(ServerWebExchange exchange, String requestId) {
    long startTime = (long) exchange.getAttributes().get(REQUEST_START_TIME);
    long duration = System.currentTimeMillis() - startTime;

    @SuppressWarnings("null")
    int statusCode = exchange.getResponse().getStatusCode().value();
    boolean isError = statusCode >= 400;

    if (isError) {
      log.error(
          "Outgoing Error Response - ID: {}, Status: {}, Duration: {}ms",
          requestId,
          statusCode,
          duration);
    } else {
      log.info(
          "Outgoing Success Response - ID: {}, Status: {}, Duration: {}ms",
          requestId,
          statusCode,
          duration);
    }
  }
}
