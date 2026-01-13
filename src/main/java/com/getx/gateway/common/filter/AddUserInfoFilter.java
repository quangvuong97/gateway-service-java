package com.getx.gateway.common.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.lang.NonNull;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.security.oauth2.core.DefaultOAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.server.resource.authentication.BearerTokenAuthentication;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;

import com.getx.gateway.common.security.AuthContext;

import reactor.core.publisher.Mono;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class AddUserInfoFilter implements GlobalFilter {

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    return ReactiveSecurityContextHolder.getContext()
        .filter(ctx -> ctx.getAuthentication() != null)
        .flatMap(securityContext -> {

          BearerTokenAuthentication auth = (BearerTokenAuthentication) securityContext
              .getAuthentication();

          AuthContext authContext = (AuthContext) ((DefaultOAuth2AuthenticatedPrincipal) auth.getPrincipal())
              .getAttribute("authContext");

          return chain.filter(exchange.mutate().request(new ServerHttpRequestDecorator(exchange.getRequest()) {
            @Override
            @NonNull
            public HttpHeaders getHeaders() {
              HttpHeaders headers = new HttpHeaders();
              headers.putAll(super.getHeaders());
              if (authContext != null) {
                headers.set("user-id", authContext.getUserId());
                headers.set("provider", authContext.getProvider());
                headers.set("authorities", String.join(",", authContext.getAuthorities()));
                headers.set("device-id", authContext.getDeviceId() != null ? authContext.getDeviceId() : "");
                headers.set("x-client-type", authContext.getClientType() != null ? authContext.getClientType() : "");
              }
              return HttpHeaders.readOnlyHttpHeaders(headers);
            }
          }).build());
        })
        .switchIfEmpty(chain.filter(exchange));
  };
}
