package com.getx.gateway.common.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.NestedConfigurationProperty;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Data
@Component
@ConfigurationProperties(prefix = "spring.security")
public class SecurityProperties {

  @NestedConfigurationProperty
  private OAuth2 oauth2 = new OAuth2();

  @Data
  public static class OAuth2 {
    @NestedConfigurationProperty
    private Resourceserver resourceserver = new Resourceserver();
    private List<PermitPattern> permitPatterns = new ArrayList<>();
  }

  @Data
  public static class Resourceserver {
    @NestedConfigurationProperty
    private Opaquetoken opaquetoken = new Opaquetoken();
  }

  @Data
  public static class Opaquetoken {
    private String clientId;
    private String clientSecret;
    private String introspectionUri;
  }

  @Data
  public static class PermitPattern {
    private String pattern;
    private String method;
  }
}
