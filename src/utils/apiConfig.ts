const HOSTED_CLOUD_URL =
  'https://ais-pre-o726wfz55rgxpbgn45whaz-260174678798.us-west2.run.app';

export function getApiEndpoint(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window === 'undefined') return cleanPath;

  // When running inside Capacitor Android APK (where origin is https://localhost or capacitor://localhost with no local backend)
  const isCapacitorOrNative =
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:' ||
    (window.location.hostname === 'localhost' && !window.location.port);

  if (isCapacitorOrNative) {
    return `${HOSTED_CLOUD_URL}${cleanPath}`;
  }
  return cleanPath;
}
