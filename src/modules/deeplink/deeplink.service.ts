import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EJsonConfig } from 'src/common/constants';
import { Platform } from './dto/deeplink.type';
import { DeeplinkConfig, GenerateHtmlOptions, StoreUrls } from './dto/deeplink.response';

@Injectable()
export class DeeplinkService {
  constructor(private readonly configService: ConfigService) {}

  detectPlatform(userAgent: string): Platform {
    const ua = userAgent.toLowerCase();

    // iOS detection
    if (/iphone|ipad|ipod/.test(ua)) {
      return Platform.IOS;
    }

    // Android detection
    if (/android/.test(ua)) {
      return Platform.ANDROID;
    }

    // Desktop detection
    if (/windows|macintosh|linux/.test(ua) && !/mobile/.test(ua)) {
      return Platform.DESKTOP;
    }

    return Platform.UNKNOWN;
  }

  buildDeeplink(challengeSessionId: string): string {
    const deeplinkConfig = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    return `${deeplinkConfig.APP_SCHEME}deeplink.getx.app/challenges/${challengeSessionId}`;
  }

  getStoreUrls(challengeSessionId: string, platform: Platform): StoreUrls {
    const config = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const appStoreUrl = config.APP_STORE_URL;
    const playStoreUrl = config.PLAY_STORE_URL;

    // Android Intent URL for better deep linking
    // Extract scheme from APP_SCHEME (remove ://)
    const scheme = config.APP_SCHEME.replace('://', '');
    const intentUrl =
      platform === Platform.ANDROID
        ? `intent://deeplink.getx.app/challenges/${challengeSessionId}#Intent;scheme=${scheme};package=${config.ANDROID_PACKAGE_NAME};S.browser_fallback_url=${encodeURIComponent(playStoreUrl)};end`
        : null;

    return { appStoreUrl, playStoreUrl, intentUrl };
  }

  generateSmartRedirectHTML(options: GenerateHtmlOptions): string {
    const { deeplink, platform, appStoreUrl, playStoreUrl, intentUrl } = options;

    // Smart App Banner for iOS
    const deeplinkConfig = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const appStoreMeta = `<meta name="apple-itunes-app" content="app-id=${deeplinkConfig.IOS_APP_ID}">`;
    const smartBanner = platform === Platform.IOS ? appStoreMeta : '';

    const storeUrl = platform === Platform.IOS ? appStoreUrl : playStoreUrl;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Đang mở ứng dụng...</title>
  ${smartBanner}
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      text-align: center;
      padding: 20px;
    }
    .loader {
      border: 4px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top: 4px solid white;
      width: 50px;
      height: 50px;
      animation: spin 1s linear infinite;
      margin-bottom: 20px;
    }
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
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
  </style>
</head>
<body>
  <div class="loader"></div>
  <div class="message">Đang mở ứng dụng...</div>
  <div style="font-size: 14px; opacity: 0.8; margin-top: 10px;">
    Nếu ứng dụng không tự động mở, vui lòng nhấn nút bên dưới
  </div>
  <a href="${storeUrl}" class="fallback-link" id="store-link" style="display: none;">
    ${platform === Platform.IOS ? 'Mở App Store' : 'Mở Play Store'}
  </a>

  <script>
    (function() {
      const deeplink = ${JSON.stringify(deeplink)};
      const storeUrl = ${JSON.stringify(storeUrl)};
      const intentUrl = ${JSON.stringify(intentUrl)};
      const platform = ${JSON.stringify(platform)};
      
      let appOpened = false;
      let timeoutId;
      const TIMEOUT_DURATION = 1500; // 1.5 seconds
      
      // Track if page becomes hidden (app opened)
      const handleVisibilityChange = () => {
        if (document.hidden) {
          appOpened = true;
          clearTimeout(timeoutId);
        }
      };
      
      // Track page blur (iOS specific)
      const handleBlur = () => {
        appOpened = true;
        clearTimeout(timeoutId);
      };
      
      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('pagehide', handleVisibilityChange);
      window.addEventListener('blur', handleBlur);
      
      // Try to open the app
      const tryOpenApp = () => {
        if (platform === 'android' && intentUrl) {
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
          const storeLink = document.getElementById('store-link');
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
      
      // Clean up event listeners after timeout
      setTimeout(() => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('pagehide', handleVisibilityChange);
        window.removeEventListener('blur', handleBlur);
      }, TIMEOUT_DURATION + 1000);
    })();
  </script>
</body>
</html>`;
  }
}
