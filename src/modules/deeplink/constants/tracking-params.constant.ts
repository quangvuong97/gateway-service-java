/**
 * List of tracking parameters from social media platforms that should be filtered
 * These parameters are added by platforms like Zalo, Facebook, Google, etc.
 */
export const TRACKING_PARAMS = [
  'zarsrc', // Zalo tracking
  'zaid', // Zalo ID
  'zalo_click_id', // Zalo click ID
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid', // Facebook click ID
  'gclid', // Google click ID
] as const;
