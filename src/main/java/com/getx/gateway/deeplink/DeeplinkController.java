package com.getx.gateway.deeplink;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.*;

import com.getx.gateway.deeplink.dto.DeeplinkRequest;
import com.getx.gateway.deeplink.enums.PlatformEnum;

@Tag(name = "DeepLink", description = "APIs xử lý deep link cho ứng dụng di động")
@RestController
@RequestMapping("/dl")
@RequiredArgsConstructor
public class DeeplinkController {

  private final DeeplinkService deeplinkService;

  @Operation(summary = "Redirect đến deeplink cho mobile app với smart detection (GET method với query params validation)")
  @GetMapping(value = "/share")
  public String redirectToDeepLinkForAll(
      @ParameterObject DeeplinkRequest deeplinkRequest,
      @RequestHeader("User-Agent") String userAgent) {
    PlatformEnum platform = deeplinkService.detectPlatform(userAgent);
    return deeplinkService.generateSmartRedirectHTML(platform, deeplinkRequest);
  }
}
