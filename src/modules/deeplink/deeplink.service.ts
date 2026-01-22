import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EJsonConfig } from 'src/common/constants';
import { BadRequestException } from 'src/common/exceptions/badRequest.exception';
import { Platform, DeeplinkType } from './dto/deeplink.type';
import { DeeplinkConfig, GenerateHtmlOptionsForAll, StoreUrls } from './dto/deeplink.response';
import { DeeplinkQueryDto } from './dto/deeplink.query';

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

  /**
   * Detect if the request is from a social media crawler (Facebook, Zalo, Twitter, Telegram, Discord, etc.)
   * @param userAgent - User agent string
   * @returns true if it's a social media crawler
   */
  isSocialMediaCrawler(userAgent: string): boolean {
    if (!userAgent) return false;

    const ua = userAgent.toLowerCase();
    const crawlerPatterns = [
      // Facebook - multiple patterns (for Facebook and Messenger)
      'facebookexternalhit', // Facebook link preview crawler (used by both Facebook and Messenger)
      'facebot', // Facebook bot
      'facebookcatalog', // Facebook catalog crawler
      'facebook', // Generic Facebook pattern
      // Twitter
      'twitterbot', // Twitter bot
      // LinkedIn
      'linkedinbot', // LinkedIn bot
      // WhatsApp - có thể có version number như WhatsApp/2.23.20.0
      'whatsapp',
      // Telegram - có thể là TelegramBot hoặc Telegram
      'telegrambot',
      'telegram',
      // Discord - có thể là Discordbot hoặc Discord
      'discordbot',
      'discord',
      // Zalo - nhiều patterns có thể
      'zalo',
      'zalobot',
      'zalo-bot',
      'zaloapp',
      // Message (Facebook Messenger) - có thể dùng Facebook patterns nhưng cũng có thể có riêng
      'messenger',
      'fb-messenger',
      // Slack
      'slackbot',
      'slack',
      // Skype
      'skypebot',
      'skype',
      // Line
      'line',
      // Viber
      'viber',
      // WeChat
      'wechat',
      // KakaoTalk
      'kakaotalk',
      // Search engines (cũng cần meta tags để index)
      'bingbot',
      'googlebot',
      'baiduspider',
      'yandexbot',
      'slurp', // Yahoo
      'duckduckbot',
    ];

    return crawlerPatterns.some((pattern) => ua.includes(pattern));
  }

  // Deep link for all types
  buildDeeplinkForAll(query: DeeplinkQueryDto): string {
    const deeplinkConfig = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const basePath = this.getDeeplinkPathForAll(query.type, query.id);

    let deeplink = `${deeplinkConfig.APP_SCHEME}${basePath}`;

    // Add query params if any
    if (query.queryParams && Object.keys(query.queryParams).length > 0) {
      const queryString = new URLSearchParams(query.queryParams).toString();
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

  getStoreUrlsForAll(query: DeeplinkQueryDto, platform: Platform): StoreUrls {
    const config = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const appStoreUrl = config.APP_STORE_URL;
    const playStoreUrl = config.PLAY_STORE_URL;

    const scheme = config.APP_SCHEME.replace('://', '');
    const deeplinkPath = this.getDeeplinkPathForAll(query.type, query.id);

    // Build full deeplink for intent URL
    let fullPath = deeplinkPath;
    if (query.queryParams && Object.keys(query.queryParams).length > 0) {
      const queryString = new URLSearchParams(query.queryParams).toString();
      fullPath += `?${queryString}`;
    }

    const intentUrl =
      platform === Platform.ANDROID
        ? `intent://${fullPath}#Intent;scheme=${scheme};package=${config.ANDROID_PACKAGE_NAME};S.browser_fallback_url=${encodeURIComponent(playStoreUrl)};end`
        : null;

    return { appStoreUrl, playStoreUrl, intentUrl };
  }

  /**
   * Generate HTML error page for bad request
   * @returns HTML string with error message
   */
  generateBadRequestHTML(): string {
    return `
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>Bad Request</title>
  </head>
  <body>
    <h1>Bad Request</h1>
    <p>Missing required parameters: type and id</p>
    <p>Example: /dl/share?type=challenge&id=14</p>
  </body>
</html>
    `.trim();
  }

  /**
   * Generate HTML with default meta tags only (for crawlers accessing URL without params)
   * @param fullUrl - Full URL for og:url
   * @returns HTML string with meta tags only
   */
  generateDefaultMetaTagsHTML(fullUrl: string): string {
    const ogUrl = fullUrl || 'https://api-dev.getx.me/dl/share';

    return `
<!doctype html>
<html lang="vi" prefix="og: https://ogp.me/ns#">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="https://cms.getx.me/getx-favicon.png" />
    <title>GetX - Đang mở ứng dụng</title>

    <!-- Primary Meta Tags -->
    <meta name="title" content="❓ Bạn trả lời đúng được bao nhiêu câu?" />
    <meta name="description" content="Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn." />

    <!-- Open Graph / Facebook / Zalo / Telegram / Message -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${ogUrl}" />
    <meta property="og:title" content="❓ Bạn trả lời đúng được bao nhiêu câu?" />
    <meta property="og:description" content="Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn." />
    <meta property="og:image" content="https://storage.googleapis.com/getx-prod/logo/avatar_1024.png" />
    <meta property="og:image:secure_url" content="https://storage.googleapis.com/getx-prod/logo/avatar_1024.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="200" />
    <meta property="og:image:height" content="200" />
    <meta property="og:image:alt" content="GetX Logo" />
    <meta property="og:site_name" content="GetX" />
    <meta property="og:locale" content="vi_VN" />
    <meta property="fb:app_id" content="" />

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:site" content="@GetX" />
    <meta name="twitter:creator" content="@GetX" />
    <meta name="twitter:url" content="${ogUrl}" />
    <meta name="twitter:title" content="❓ Bạn trả lời đúng được bao nhiêu câu?" />
    <meta name="twitter:description" content="Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn." />
    <meta name="twitter:image" content="https://storage.googleapis.com/getx-prod/logo/avatar_1024.png" />
    <meta name="twitter:image:alt" content="GetX Logo" />
  </head>
  <body>
    <h1>GetX</h1>
    <p>Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn.</p>
  </body>
</html>
    `.trim();
  }

  /**
   * Handle deeplink request and generate appropriate HTML response
   * @param query - Query parameters
   * @param userAgent - User agent string
   * @param fullUrl - Full URL for og:url meta tag
   * @returns Object with html content and status code
   */
  handleDeeplinkRequest(
    query: DeeplinkQueryDto,
    userAgent: string,
    fullUrl: string,
  ): { html: string; statusCode: number; shouldCache: boolean } {
    const isCrawler = this.isSocialMediaCrawler(userAgent);

    // If crawler and missing required params, return HTML with default meta tags
    if (isCrawler && (!query.type || !query.id)) {
      const html = this.generateDefaultMetaTagsHTML(fullUrl);
      return { html, statusCode: 200, shouldCache: true };
    }

    // Validate required params for non-crawler requests
    if (!query.type || !query.id) {
      const html = this.generateBadRequestHTML();
      return { html, statusCode: 400, shouldCache: false };
    }

    // Generate full deeplink HTML with redirect logic
    const platform = this.detectPlatform(userAgent);
    const deeplink = this.buildDeeplinkForAll(query);
    const { appStoreUrl, playStoreUrl, intentUrl } = this.getStoreUrlsForAll(query, platform);

    const html = this.generateSmartRedirectHTMLForAll({
      deeplink,
      platform,
      appStoreUrl,
      playStoreUrl,
      intentUrl,
      type: query.type,
      id: query.id,
      fullUrl,
      isCrawler,
    });

    return { html, statusCode: 200, shouldCache: isCrawler };
  }

  generateSmartRedirectHTMLForAll(options: GenerateHtmlOptionsForAll): string {
    const { deeplink, platform, appStoreUrl, playStoreUrl, intentUrl, fullUrl, isCrawler } = options;

    // Smart App Banner for iOS
    const deeplinkConfig = this.configService.get<DeeplinkConfig>(EJsonConfig.DEEPLINK_CONFIG);
    const appStoreMeta = `<meta name="apple-itunes-app" content="app-id=${deeplinkConfig.IOS_APP_ID}">`;
    const smartBanner = platform === Platform.IOS ? appStoreMeta : '';

    const storeUrl = platform === Platform.IOS ? appStoreUrl : playStoreUrl;

    // Use full URL for og:url, fallback to default if not provided
    const ogUrl = fullUrl || 'https://api-dev.getx.me/dl/share';

    // Original mobile HTML for iOS/Android
    return `
<!doctype html>
<html lang="vi" prefix="og: https://ogp.me/ns#">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="icon" href="https://cms.getx.me/getx-favicon.png" />
    <title>GetX - Đang mở ứng dụng</title>

    <!-- Primary Meta Tags -->
    <meta name="title" content="❓ Bạn trả lời đúng được bao nhiêu câu?" />
    <meta name="description" content="Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn." />

    <!-- Open Graph / Facebook / Zalo / Telegram / Message -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${ogUrl}" />
    <meta property="og:title" content="❓ Bạn trả lời đúng được bao nhiêu câu?" />
    <meta property="og:description" content="Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn." />
    <!-- Using smaller square image (200x200) for compact preview on Zalo/Message -->
    <meta property="og:image" content="https://storage.googleapis.com/getx-prod/logo/avatar_1024.png" />
    <meta property="og:image:secure_url" content="https://storage.googleapis.com/getx-prod/logo/avatar_1024.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="200" />
    <meta property="og:image:height" content="200" />
    <meta property="og:image:alt" content="GetX Logo" />
    <meta property="og:site_name" content="GetX" />
    <meta property="og:locale" content="vi_VN" />
    <!-- Additional Facebook/Messenger meta tags -->
    <meta property="fb:app_id" content="" />

    <!-- Twitter Card - Using summary for compact preview (small image on left) -->
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:site" content="@GetX" />
    <meta name="twitter:creator" content="@GetX" />
    <meta name="twitter:url" content="${ogUrl}" />
    <meta name="twitter:title" content="❓ Bạn trả lời đúng được bao nhiêu câu?" />
    <meta name="twitter:description" content="Những câu hỏi tưởng dễ mà sai rất nhiều. Mở thử và kiểm tra tư duy của bạn." />
    <meta name="twitter:image" content="https://storage.googleapis.com/getx-prod/logo/avatar_1024.png" />
    <meta name="twitter:image:alt" content="GetX Logo" />

    <!-- Additional Meta Tags -->
    <meta name="theme-color" content="#3640E0" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />

    ${smartBanner}
    <style>
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        margin: 0;
        background: linear-gradient(135deg, #0f1724 0%, #1e293b 50%, #0f1724 100%);
        background-size: 200% 200%;
        animation: gradientShift 8s ease infinite;
        color: #e6eef8;
        text-align: center;
        padding: 20px;
        position: relative;
        overflow-x: hidden;
      }

      @keyframes gradientShift {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }

      /* Decorative background elements */
      body::before {
        content: '';
        position: absolute;
        top: -50%;
        left: -50%;
        width: 200%;
        height: 200%;
        background: radial-gradient(circle, rgba(54, 64, 224, 0.1) 0%, transparent 70%);
        animation: pulse 4s ease-in-out infinite;
      }

      @keyframes pulse {
        0%, 100% { transform: scale(1); opacity: 0.5; }
        50% { transform: scale(1.1); opacity: 0.8; }
      }

      .container {
        position: relative;
        z-index: 1;
        max-width: 420px;
        width: 100%;
        animation: fadeInUp 0.6s ease-out;
      }

      @keyframes fadeInUp {
        from {
          opacity: 0;
          transform: translateY(20px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .card {
        background: rgba(15, 23, 42, 0.8);
        backdrop-filter: blur(20px);
        border: 1px solid rgba(54, 64, 224, 0.2);
        border-radius: 24px;
        padding: 40px 30px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4), 0 0 40px rgba(54, 64, 224, 0.1);
        margin-bottom: 24px;
      }

      .logo-container {
        margin-bottom: 32px;
        display: flex;
        justify-content: center;
        align-items: center;
      }

      .logo {
        width: 180px;
        height: 180px;
        margin: 0 auto;
      }

      .logo img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }

      .loader-container {
        margin: 32px 0;
      }

      .loader {
        width: 60px;
        height: 60px;
        margin: 0 auto 24px;
        border: 6px solid rgba(54, 64, 224, 0.2);
        border-top: 6px solid #3640E0;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }


      .message {
        font-size: 20px;
        font-weight: 600;
        margin-bottom: 12px;
        color: #e6eef8;
        line-height: 1.4;
      }

      .sub-message {
        font-size: 15px;
        color: #9fb0c8;
        line-height: 1.6;
        margin-top: 8px;
      }

      .dots {
        display: inline-flex;
        gap: 6px;
        margin-top: 16px;
      }

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #3640E0;
        animation: dotPulse 1.4s ease-in-out infinite;
      }

      .dot:nth-child(2) {
        animation-delay: 0.2s;
      }

      .dot:nth-child(3) {
        animation-delay: 0.4s;
      }

      @keyframes dotPulse {
        0%, 100% {
          opacity: 0.3;
          transform: scale(0.8);
        }
        50% {
          opacity: 1;
          transform: scale(1.2);
        }
      }

      .fallback-link {
        margin-top: 24px;
        padding: 16px 32px;
        background: linear-gradient(135deg, #3640E0 0%, #4a56f0 100%);
        border: none;
        border-radius: 16px;
        color: #ffffff;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 16px;
        font-weight: 600;
        transition: all 0.3s ease;
        box-shadow: 0 4px 20px rgba(54, 64, 224, 0.4);
        cursor: pointer;
        animation: buttonPulse 2s ease-in-out infinite;
      }

      .fallback-link:hover,
      .fallback-link:active {
        transform: translateY(-2px);
        box-shadow: 0 6px 30px rgba(54, 64, 224, 0.6);
      }

      @keyframes buttonPulse {
        0%, 100% {
          box-shadow: 0 4px 20px rgba(54, 64, 224, 0.4);
        }
        50% {
          box-shadow: 0 4px 30px rgba(54, 64, 224, 0.7);
        }
      }

      .fallback-link.hidden {
        display: none;
      }

      .fallback-link.visible {
        display: inline-flex;
        animation: slideUp 0.4s ease-out;
      }

      @keyframes slideUp {
        from {
          opacity: 0;
          transform: translateY(20px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .info-text {
        font-size: 13px;
        color: #64748b;
        margin-top: 20px;
        line-height: 1.5;
      }

      @media (max-width: 480px) {
        .card {
          padding: 32px 24px;
          border-radius: 20px;
        }

        .logo {
          width: 150px;
          height: 150px;
        }

        .message {
          font-size: 18px;
        }

        .sub-message {
          font-size: 14px;
        }
      }

      @media (prefers-color-scheme: light) {
        body {
          background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #f8fafc 100%);
          color: #0f1724;
        }

        .card {
          background: rgba(255, 255, 255, 0.9);
          border-color: rgba(54, 64, 224, 0.3);
        }

        .message {
          color: #0f1724;
        }

        .sub-message {
          color: #475569;
        }
      }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="card">
        <div class="logo-container">
          <div class="logo">
            <img src="https://storage.googleapis.com/getx-prod/logo/logo-get-x.png" alt="GetX Logo" />
          </div>
        </div>

        <div class="loader-container">
          <div class="loader"></div>
          <div class="message">Đang mở ứng dụng...</div>
          <div class="dots">
            <span class="dot"></span>
            <span class="dot"></span>
            <span class="dot"></span>
          </div>
        </div>

        <div class="sub-message">
          Vui lòng đợi trong giây lát
        </div>

        <a
          href="https://play.google.com/store/apps/details?id=me.getx.app"
          class="fallback-link hidden"
          id="store-link"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"></path>
          </svg>
          Mở Play Store
        </a>

        <div class="info-text" id="info-text" style="display: none">
          Nếu ứng dụng không tự động mở, vui lòng nhấn nút bên trên
        </div>
      </div>
    </div>
  
    <script>
      (function() {
        const isCrawler = ${JSON.stringify(isCrawler || false)};
        
        // If this is a social media crawler, don't redirect - just show meta tags
        if (isCrawler) {
          // Crawlers don't need redirect, they just need meta tags (already in <head>)
          return;
        }

        const deeplink = ${JSON.stringify(deeplink)};
        const storeUrl = ${JSON.stringify(storeUrl)};
        const intentUrl = ${JSON.stringify(intentUrl)};
        const platform = ${JSON.stringify(platform)};
        
        let appOpened = false;
        let redirectedToStore = false;
        let timeoutId;
        const TIMEOUT_DURATION = 1500; // 1.5 seconds
        
        // Get DOM elements
        const storeLink = document.getElementById("store-link");
        const infoText = document.getElementById("info-text");
        const messageEl = document.querySelector(".message");
        const subMessageEl = document.querySelector(".sub-message");
        
        // Track if page becomes hidden (app opened)
        const handleVisibilityChange = () => {
          if (document.hidden) {
            appOpened = true;
            clearTimeout(timeoutId);
            if (messageEl) {
              messageEl.textContent = "Đang chuyển đến ứng dụng...";
            }
          }
        };
        
        // Track page blur (iOS specific)
        const handleBlur = () => {
          appOpened = true;
          clearTimeout(timeoutId);
          if (messageEl) {
            messageEl.textContent = "Đang chuyển đến ứng dụng...";
          }
        };
        
        // Track page focus (when user returns)
        const handleFocus = () => {
          if (appOpened || redirectedToStore) {
            showSuccessMessage();
          }
        };
        
        document.addEventListener("visibilitychange", handleVisibilityChange);
        window.addEventListener("pagehide", handleVisibilityChange);
        window.addEventListener("blur", handleBlur);
        
        // Try to open the app
        const tryOpenApp = () => {
          if (platform === "android" && intentUrl) {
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
            // Show fallback button with animation
            if (storeLink) {
              storeLink.classList.remove("hidden");
              storeLink.classList.add("visible");
            }
            
            // Show info text
            if (infoText) {
              infoText.style.display = "block";
              setTimeout(() => {
                infoText.style.opacity = "1";
              }, 100);
            }

            // Update messages
            if (messageEl) {
              messageEl.textContent = "Ứng dụng chưa được cài đặt?";
            }
            if (subMessageEl) {
              subMessageEl.textContent = "Nhấn nút bên dưới để tải ứng dụng";
            }

            // Auto redirect after showing the link for a moment
            setTimeout(() => {
              if (!appOpened && storeUrl01 !== "#") {
                window.location.href = storeUrl01;
              }
            }, 1000);
          }
        };
        
        // Delay redirect slightly to allow crawlers to read meta tags first
        // This helps social media platforms (Zalo, Message, etc.) parse Open Graph tags
        const CRAWLER_DELAY = 300; // 300ms delay for crawlers to read meta tags
        
        setTimeout(() => {
          // Start the process
          tryOpenApp();
          
          // Set timeout for fallback
          timeoutId = setTimeout(fallbackToStore, TIMEOUT_DURATION);
        }, CRAWLER_DELAY);

        // Clean up event listeners after timeout
        setTimeout(() => {
          document.removeEventListener(
            "visibilitychange",
            handleVisibilityChange,
          );
          window.removeEventListener("pagehide", handleVisibilityChange);
          window.removeEventListener("blur", handleBlur);
        }, TIMEOUT_DURATION + 1000);
      })();
    </script>
  </body>
  </html>`;
  }
}
