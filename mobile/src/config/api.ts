const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export function getApiUrl(): string {
  if (!configuredUrl || !/^https?:\/\/[^/\s]+(?:\/[^\s]*)?$/.test(configuredUrl)) {
    throw new Error('Configura EXPO_PUBLIC_API_URL con un indirizzo HTTP o HTTPS valido.');
  }

  return configuredUrl;
}
