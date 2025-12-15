import { Platform } from './deeplink.type';

export interface DeeplinkConfig {
  APP_SCHEME: string; // URL scheme đã đăng ký trong mobile app (ví dụ: "getx://")
  IOS_APP_ID: string; // App ID từ App Store Connect
  ANDROID_PACKAGE_NAME: string; // Package name từ Android app (ví dụ: "me.getx.app")
  PLAY_STORE_URL: string; // Link đến Play Store
  APP_STORE_URL: string; // Link đến App Store
}

export interface StoreUrls {
  appStoreUrl: string;
  playStoreUrl: string;
  intentUrl: string | null;
}

export interface GenerateHtmlOptions {
  deeplink: string;
  platform: Platform;
  appStoreUrl: string;
  playStoreUrl: string;
  intentUrl: string | null;
}

export interface GenerateHtmlOptionsForAll {
  deeplink: string;
  platform: Platform;
  appStoreUrl: string;
  playStoreUrl: string;
  intentUrl: string | null;
  type: string;
  id: string | number;
}
