package com.getx.gateway.common.exception;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.web.reactive.error.ErrorWebExceptionHandler;
import org.springframework.core.Ordered;
import org.springframework.lang.NonNull;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.core.io.buffer.DataBufferFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebExchange;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE) // Chạy trước DefaultErrorWebExceptionHandler
public class GlobalExceptionHandler implements ErrorWebExceptionHandler {

  private final ObjectMapper objectMapper = new ObjectMapper()
      .registerModule(new JavaTimeModule())
      .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

  @Override
  @NonNull
  public Mono<Void> handle(@NonNull ServerWebExchange exchange, @NonNull Throwable ex) {
    // Xác định HTTP status và error message
    HttpStatus status = determineHttpStatus(ex);
    String errorMessage = determineErrorMessage(ex);

    // Log exception 1 lần duy nhất
    logException(exchange, ex, status);

    // Tạo error response
    Map<String, Object> errorResponse = createErrorResponse(exchange, ex, status, errorMessage);

    // Set response status và headers
    exchange.getResponse().setStatusCode(status);
    exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);

    // Write error response
    try {
      DataBufferFactory bufferFactory = exchange.getResponse().bufferFactory();
      String jsonResponse = objectMapper.writeValueAsString(errorResponse);
      DataBuffer buffer = bufferFactory.wrap(jsonResponse.getBytes());
      return exchange.getResponse().writeWith(Mono.just(buffer));
    } catch (JsonProcessingException e) {
      log.error("Error serializing error response", e);
      return exchange.getResponse().setComplete();
    }
  }

  private void logException(ServerWebExchange exchange, Throwable ex, HttpStatus status) {
    String path = exchange.getRequest().getPath().pathWithinApplication().value();
    String method = exchange.getRequest().getMethod() != null ? exchange.getRequest().getMethod().name() : "UNKNOWN";
    String requestId = exchange.getRequest().getHeaders().getFirst("X-Request-ID");

    // Log với format nhất quán
    if (status.is5xxServerError()) {
      log.error(
          "Server Error [Request-ID: {}] - Method: {}, Path: {}, Status: {}, Message: {}",
          requestId,
          method,
          path,
          status.value(),
          ex.getMessage(),
          ex);
    } else if (status.is4xxClientError()) {
      // Log client errors ở mức WARN, không log stack trace
      log.warn(
          "Client Error [Request-ID: {}] - Method: {}, Path: {}, Status: {}, Message: {}",
          requestId,
          method,
          path,
          status.value(),
          ex.getMessage());
    } else {
      log.error(
          "Unexpected Error [Request-ID: {}] - Method: {}, Path: {}, Status: {}, Message: {}",
          requestId,
          method,
          path,
          status.value(),
          ex.getMessage(),
          ex);
    }
  }

  private HttpStatus determineHttpStatus(Throwable ex) {
    if (ex instanceof ResponseStatusException rse) {
      return HttpStatus.resolve(rse.getStatusCode().value()) != null
          ? HttpStatus.valueOf(rse.getStatusCode().value())
          : HttpStatus.INTERNAL_SERVER_ERROR;
    }

    if (ex instanceof OAuth2AuthenticationException oauthEx) {
      OAuth2Error error = oauthEx.getError();
      if (error != null && error.getUri() != null && error.getUri().startsWith("status:")) {
        try {
          int statusCode = Integer.parseInt(error.getUri().substring(7));
          return HttpStatus.valueOf(statusCode);
        } catch (NumberFormatException e) {
          return HttpStatus.UNAUTHORIZED;
        }
      }
      return HttpStatus.UNAUTHORIZED;
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private String determineErrorMessage(Throwable ex) {
    if (ex instanceof ResponseStatusException rse) {
      return rse.getReason() != null ? rse.getReason() : rse.getMessage();
    }

    if (ex instanceof OAuth2AuthenticationException oauthEx) {
      OAuth2Error error = oauthEx.getError();
      if (error != null && error.getDescription() != null) {
        return error.getDescription();
      }
      return "Unauthorized";
    }

    return ex.getMessage() != null ? ex.getMessage() : "An error occurred while processing your request";
  }

  private Map<String, Object> createErrorResponse(
      ServerWebExchange exchange,
      Throwable ex,
      HttpStatus status,
      String errorMessage) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("timestamp", Instant.now());
    body.put("status", status.value());
    body.put("error", status.getReasonPhrase());
    body.put("message", errorMessage);
    body.put("path", exchange.getRequest().getPath().pathWithinApplication().value());

    String requestId = exchange.getRequest().getHeaders().getFirst("X-Request-ID");
    if (requestId != null) {
      body.put("requestId", requestId);
    }

    return body;
  }
}
