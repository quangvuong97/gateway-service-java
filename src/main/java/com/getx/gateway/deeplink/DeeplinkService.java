package com.getx.gateway.deeplink;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

import com.getx.gateway.deeplink.dto.DeeplinkRequest;
import com.getx.gateway.deeplink.enums.PlatformEnum;

import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class DeeplinkService {

  private static final Pattern IOS_PATTERN = Pattern.compile(".*(iphone|ipad|ipod).*");
  private static final Pattern ANDROID_PATTERN = Pattern.compile(".*android.*");
  private static final Pattern DESKTOP_OS_PATTERN = Pattern.compile("windows|macintosh|linux");
  private static final Pattern MOBILE_PATTERN = Pattern.compile("mobile");

  private final String DEEPLINK_HOST = "deeplink.getx.app";

  @Value("${app.deeplink.scheme}")
  private String appScheme;

  @Value("${app.store.ios}")
  private String appStoreUrl;

  @Value("${app.store.android}")
  private String playStoreUrl;

  @Value("${app.android.package}")
  private String androidPackageName;

  @Value("${app.ios.appid}")
  private String iosAppId;

  public PlatformEnum detectPlatform(String userAgent) {
    if (userAgent == null) {
      return PlatformEnum.UNKNOWN;
    }

    String ua = userAgent.toLowerCase();

    if (IOS_PATTERN.matcher(ua).matches()) {
      return PlatformEnum.IOS;
    }
    if (ANDROID_PATTERN.matcher(ua).find()) {
      return PlatformEnum.ANDROID;
    }
    if ((DESKTOP_OS_PATTERN.matcher(ua).find()) && !MOBILE_PATTERN.matcher(ua).find()) {
      return PlatformEnum.DESKTOP;
    }

    return PlatformEnum.UNKNOWN;
  }

  private String buildDeeplinkForAll(DeeplinkRequest deeplinkRequest) {
    String path = String.format("%s/%s/%d",
        DEEPLINK_HOST,
        deeplinkRequest.getType().getValue(),
        deeplinkRequest.getId());

    UriComponentsBuilder deeplink = UriComponentsBuilder
        .fromUriString(appScheme + path);

    if (deeplinkRequest.getQueryParams() != null && !deeplinkRequest.getQueryParams().isEmpty()) {
      deeplink.query(deeplinkRequest.getQueryParams());
    }

    return deeplink.build().toString();
  }

  public String generateSmartRedirectHTML(PlatformEnum platform, DeeplinkRequest deeplinkRequest) {
    String deeplink = this.buildDeeplinkForAll(deeplinkRequest);
    String intentUrl = this.getStoreUrls(deeplinkRequest, platform);
    String storeUrl = platform == PlatformEnum.IOS ? this.appStoreUrl : this.playStoreUrl;
    String smartBanner = platform == PlatformEnum.IOS
        ? String.format("<meta name=\"apple-itunes-app\" content=\"app-id=%s\">", iosAppId)
        : "";

    return String.format("""
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Đang mở ứng dụng...</title>
          %s
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              background: linear-gradient(135deg, #667eea 0%%, #764ba2 100%%);
              color: white;
              text-align: center;
              padding: 20px;
            }
            .loader {
              border: 4px solid rgba(255, 255, 255, 0.3);
              border-radius: 50%%;
              border-top: 4px solid white;
              width: 50px;
              height: 50px;
              animation: spin 1s linear infinite;
              margin-bottom: 20px;
            }
            @keyframes spin {
              0%% { transform: rotate(0deg); }
              100%% { transform: rotate(360deg); }
            }
            .message {
              font-size: 18px;
              margin-bottom: 10px;
            }
            .fallback-link {
              margin-top: 30px;
              padding: 15px 30px;
              background: rgba(255, 255, 255, 0.2);
              border: 2px solid white;
              border-radius: 25px;
              color: white;
              text-decoration: none;
              display: inline-block;
              font-size: 16px;
              transition: all 0.3s;
            }
            .fallback-link:hover {
              background: rgba(255, 255, 255, 0.3);
              transform: translateY(-2px);
            }
            .success-icon {
              font-size: 60px;
              margin-bottom: 20px;
            }
            .success-message {
              display: none;
            }
            .success-message.show {
              display: block;
            }
            .loading-content {
              display: flex;
              flex-direction: column;
              align-items: center;
            }
            .loading-content.hide {
              display: none;
            }
          </style>
        </head>
        <body>
          <div id="loading-content" class="loading-content">
            <div class="loader"></div>
            <div class="message">Đang mở ứng dụng...</div>
            <div style="font-size: 14px; opacity: 0.8; margin-top: 10px;">
              Nếu ứng dụng không tự động mở, vui lòng nhấn nút bên dưới
            </div>
            <a href="%s" class="fallback-link" id="store-link" style="display: none;">
              %s
            </a>
          </div>

          <div id="success-content" class="success-message">
            <div class="success-icon">✓</div>
            <div class="message" id="success-message-text">Bạn đã được điều hướng đến Ứng dụng</div>
          </div>

          <script>
            (function() {
              const deeplink = '%s';
              const storeUrl = '%s';
              const intentUrl = %s;
              const platform = '%s';

              let appOpened = false;
              let redirectedToStore = false;
              let timeoutId;
              const TIMEOUT_DURATION = 1500; // 1.5 seconds

              const loadingContent = document.getElementById('loading-content');
              const successContent = document.getElementById('success-content');
              const successMessageText = document.getElementById('success-message-text');
              const storeLink = document.getElementById('store-link');

              // Show success message when user returns to browser
              const showSuccessMessage = () => {
                if (loadingContent && successContent && successMessageText) {
                  loadingContent.classList.add('hide');
                  successContent.classList.add('show');

                  if (appOpened) {
                    successMessageText.textContent = 'Bạn đã được điều hướng đến Ứng dụng';
                  } else if (redirectedToStore) {
                    successMessageText.textContent = 'Bạn đã được điều hướng đến Store';
                  }
                }
              };

              // Track if page becomes hidden (app opened)
              const handleVisibilityChange = () => {
                if (document.hidden) {
                  appOpened = true;
                  clearTimeout(timeoutId);
                } else {
                  // Page becomes visible again (user returned to browser)
                  if (appOpened || redirectedToStore) {
                    showSuccessMessage();
                  }
                }
              };

              // Track page blur (iOS specific)
              const handleBlur = () => {
                appOpened = true;
                clearTimeout(timeoutId);
              };

              // Track page focus (when user returns)
              const handleFocus = () => {
                if (appOpened || redirectedToStore) {
                  showSuccessMessage();
                }
              };

              document.addEventListener('visibilitychange', handleVisibilityChange);
              window.addEventListener('pagehide', handleVisibilityChange);
              window.addEventListener('blur', handleBlur);
              window.addEventListener('focus', handleFocus);

              // Try to open the app
              const tryOpenApp = () => {
                if (platform === 'ANDROID' && intentUrl) {
                  // Use Intent URL for Android (better detection)
                  window.location.href = intentUrl;
                } else {
                  // Use custom URL scheme
                  window.location.href = deeplink;
                }
              };

              // Fallback to store if app doesn't open
              const fallbackToStore = () => {
                if (!appOpened) {
                  redirectedToStore = true;
                  if (storeLink) {
                    storeLink.style.display = 'inline-block';
                  }
                  // Auto redirect after showing the link for a moment
                  setTimeout(() => {
                    if (!appOpened) {
                      window.location.href = storeUrl;
                    }
                  }, 1000);
                }
              };

              // Start the process
              tryOpenApp();

              // Set timeout for fallback
              timeoutId = setTimeout(fallbackToStore, TIMEOUT_DURATION);
            })();
          </script>
        </body>
        </html>
        """,
        smartBanner,
        storeUrl,
        platform == PlatformEnum.IOS ? "Mở App Store" : "Mở Play Store",
        deeplink,
        storeUrl,
        intentUrl != null ? "'" + intentUrl + "'" : "null",
        platform);
  }

  private String getStoreUrls(DeeplinkRequest request, PlatformEnum platform) {
    if (platform != PlatformEnum.ANDROID)
      return null;

    String scheme = appScheme.replace("://", "");
    String deeplinkPath = String.format("%s/%s/%d", DEEPLINK_HOST, request.getType().getValue(), request.getId());

    @SuppressWarnings("null")
    UriComponentsBuilder fullPathBuilder = UriComponentsBuilder.fromPath(deeplinkPath);
    if (request.getQueryParams() != null && !request.getQueryParams().isEmpty()) {
      fullPathBuilder.query(request.getQueryParams());
    }

    return String.format(
        "intent://%s#Intent;scheme=%s;package=%s;S.browser_fallback_url=%s;end",
        fullPathBuilder.build().toString(), scheme, androidPackageName, playStoreUrl);
  }
}
