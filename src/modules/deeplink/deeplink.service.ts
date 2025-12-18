import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EJsonConfig } from 'src/common/constants';
import { BadRequestException } from 'src/common/exceptions/badRequest.exception';
import { Platform, DeeplinkType } from './dto/deeplink.type';
import { DeeplinkConfig, GenerateHtmlOptions, GenerateHtmlOptionsForAll, StoreUrls } from './dto/deeplink.response';
import { TRACKING_PARAMS } from './constants/tracking-params.constant';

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
    <a href="${storeUrl}" class="fallback-link" id="store-link" style="display: none;">
      ${platform === Platform.IOS ? 'Mở App Store' : 'Mở Play Store'}
    </a>
  </div>
  
  <div id="success-content" class="success-message">
    <div class="success-icon">✓</div>
    <div class="message" id="success-message-text">Bạn đã được điều hướng đến Ứng dụng</div>
  </div>

  <script>
    (function() {
      const deeplink = ${JSON.stringify(deeplink)};
      const storeUrl = ${JSON.stringify(storeUrl)};
      const intentUrl = ${JSON.stringify(intentUrl)};
      const platform = ${JSON.stringify(platform)};
      
      let appOpened = false;
      let redirectedToStore = false;
      let timeoutId;
      const TIMEOUT_DURATION = 1500; // 1.5 seconds
      
      const loadingContent = document.getElementById('loading-content');
      const successContent = document.getElementById('success-content');
      const successMessageText = document.getElementById('success-message-text');
      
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
          redirectedToStore = true;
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
    })();
  </script>
</body>
</html>`;
  }

  // TODO: Thử nghiệm với tất cả các type -------------------------------------------------------------------------------------------------
  /**
   * @param type - Loại deeplink
   * @param id - ID của resource
   * @param queryParams - Các query params
   * @returns - Deeplink đầy đủ
   */
  // Deep link for all types
  buildDeeplinkForAll(type: DeeplinkType | string, id: number | string, queryParams?: Record<string, string>): string {
    const deeplinkConfig = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const basePath = this.getDeeplinkPathForAll(type, id);

    let deeplink = `${deeplinkConfig.APP_SCHEME}${basePath}`;

    // Add query params if any
    if (queryParams && Object.keys(queryParams).length > 0) {
      const queryString = new URLSearchParams(queryParams).toString();
      deeplink += `?${queryString}`;
    }

    return deeplink;
  }

  private getDeeplinkPathForAll(type: DeeplinkType | string, id: number | string): string {
    // Map type to path
    const normalizedType = type.toLowerCase();
    const pathMap: Record<string, string> = {
      [DeeplinkType.CHALLENGE]: `deeplink.getx.app/${DeeplinkType.CHALLENGE}/${id}`,
      [DeeplinkType.EXAM]: `deeplink.getx.app/${DeeplinkType.EXAM}/${id}`,
    };

    const path = pathMap[normalizedType];
    if (!path) {
      const validTypes = Object.values(DeeplinkType).join(', ');
      throw new BadRequestException(`Invalid deeplink type: ${type}. Valid types are: ${validTypes}`);
    }

    return path;
  }

  getStoreUrlsForAll(
    type: DeeplinkType | string,
    id: number | string,
    platform: Platform,
    queryParams?: Record<string, string>,
  ): StoreUrls {
    const config = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const appStoreUrl = config.APP_STORE_URL;
    const playStoreUrl = config.PLAY_STORE_URL;

    const scheme = config.APP_SCHEME.replace('://', '');
    const deeplinkPath = this.getDeeplinkPathForAll(type, id);

    // Build full deeplink for intent URL
    let fullPath = deeplinkPath;
    if (queryParams && Object.keys(queryParams).length > 0) {
      const queryString = new URLSearchParams(queryParams).toString();
      fullPath += `?${queryString}`;
    }

    const intentUrl =
      platform === Platform.ANDROID
        ? `intent://${fullPath}#Intent;scheme=${scheme};package=${config.ANDROID_PACKAGE_NAME};S.browser_fallback_url=${encodeURIComponent(playStoreUrl)};end`
        : null;

    return { appStoreUrl, playStoreUrl, intentUrl };
  }

  /**
   * Parse và merge query params từ queryParams (encoded string) và additional params
   * @param queryParams - Encoded query params string (ví dụ: "tab%3Ddetails%26mode%3Dpreview")
   * @param additionalParams - Additional query params từ URL
   * @returns Merged and sanitized query params
   */
  parseAndMergeQueryParams(queryParams?: string, additionalParams?: Record<string, unknown>): Record<string, string> {
    let parsedQueryParams: Record<string, string> = {};

    // Parse queryParams nếu có (decode URL và parse thành object)
    if (queryParams) {
      try {
        // Decode URL: tab%3Ddetails%26mode%3Dpreview -> tab=details&mode=preview
        const decoded = decodeURIComponent(queryParams);
        // Parse thành object: tab=details&mode=preview -> { tab: "details", mode: "preview" }
        const params = new URLSearchParams(decoded);
        params.forEach((value, key) => {
          parsedQueryParams[key] = value;
        });
      } catch (error) {
        // Nếu decode/parse fail, ignore queryParams
        parsedQueryParams = {};
      }
    }

    // Normalize additional params về Record<string, string>
    const normalizedAdditionalParams: Record<string, string> = {};
    if (additionalParams) {
      Object.entries(additionalParams).forEach(([key, value]) => {
        if (typeof value === 'string') {
          normalizedAdditionalParams[key] = value;
        } else if (Array.isArray(value) && value.length > 0) {
          // Lấy giá trị đầu tiên nếu là array
          normalizedAdditionalParams[key] = String(value[0]);
        }
      });
    }

    // Merge parsed queryParams với additional params (additional params sẽ override nếu trùng key)
    const allQueryParams = {
      ...parsedQueryParams,
      ...normalizedAdditionalParams,
    };

    // Sanitize query params - remove reserved keywords
    return this.sanitizeQueryParams(allQueryParams);
  }

  /**
   * Sanitize query params by removing reserved keywords that conflict with path params
   * and tracking parameters from social media platforms (Zalo, Facebook, Google, etc.)
   * @param queryParams - Raw query params
   * @returns Sanitized query params without reserved keywords and tracking params
   */
  sanitizeQueryParams(queryParams: Record<string, string>): Record<string, string> {
    if (!queryParams || Object.keys(queryParams).length === 0) {
      return {};
    }

    const reservedKeywords = ['type', 'id']; // Các keywords không được dùng trong query
    const lowerTrackingParams = TRACKING_PARAMS.map((p) => p.toLowerCase());
    const sanitized: Record<string, string> = {};

    Object.keys(queryParams).forEach((key) => {
      const lowerKey = key.toLowerCase();
      // Skip reserved keywords and tracking parameters
      if (!reservedKeywords.includes(lowerKey) && !lowerTrackingParams.includes(lowerKey)) {
        sanitized[key] = queryParams[key];
      }
    });

    return sanitized;
  }

  generateSmartRedirectHTMLForAll(options: GenerateHtmlOptionsForAll): string {
    const { deeplink, platform, appStoreUrl, playStoreUrl, intentUrl } = options;

    // Smart App Banner for iOS
    const deeplinkConfig = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const appStoreMeta = `<meta name="apple-itunes-app" content="app-id=${deeplinkConfig.IOS_APP_ID}">`;
    const smartBanner = platform === Platform.IOS ? appStoreMeta : '';

    const storeUrl = platform === Platform.IOS ? appStoreUrl : playStoreUrl;

    // Original mobile HTML for iOS/Android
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
      <a href="${storeUrl}" class="fallback-link" id="store-link" style="display: none;">
        ${platform === Platform.IOS ? 'Mở App Store' : 'Mở Play Store'}
      </a>
    </div>
    
    <div id="success-content" class="success-message">
      <div class="success-icon">✓</div>
      <div class="message" id="success-message-text">Bạn đã được điều hướng đến Ứng dụng</div>
    </div>
  
    <script>
      (function() {
        const deeplink = ${JSON.stringify(deeplink)};
        const storeUrl = ${JSON.stringify(storeUrl)};
        const intentUrl = ${JSON.stringify(intentUrl)};
        const platform = ${JSON.stringify(platform)};
        
        let appOpened = false;
        let redirectedToStore = false;
        let timeoutId;
        const TIMEOUT_DURATION = 1500; // 1.5 seconds
        
        const loadingContent = document.getElementById('loading-content');
        const successContent = document.getElementById('success-content');
        const successMessageText = document.getElementById('success-message-text');
        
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
            redirectedToStore = true;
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
      })();
    </script>
  </body>
  </html>`;
  }
}
