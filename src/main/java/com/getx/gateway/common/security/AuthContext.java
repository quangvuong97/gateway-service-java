package com.getx.gateway.common.security;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AuthContext {
  private String userId;
  private String provider;
  private List<String> authorities;
  private String clientType;
  private String deviceId;

  public static AuthContext fromMap(Map<String, Object> map) {
    if (map == null) {
      return null;
    }

    AuthContext context = new AuthContext();
    context.setUserId(getStringValue(map, "userId"));
    context.setProvider(getStringValue(map, "provider"));
    context.setClientType(getStringValue(map, "clientType"));
    context.setDeviceId(getStringValue(map, "deviceId"));

    if (map.containsKey("authorities")) {
      @SuppressWarnings("unchecked")
      List<String> authorities = (List<String>) map.getOrDefault("authorities", List.of());
      context.setAuthorities(authorities);
    }

    return context;
  }

  private static String getStringValue(Map<String, Object> map, String key) {
    return map.containsKey(key) ? String.valueOf(map.get(key)) : null;
  }
}
