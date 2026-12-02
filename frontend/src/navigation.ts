// lets code outside the screens (like the api interceptor) move to another screen
import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

// clears the screen history and goes to Login, optionally showing a message there
export function resetToLogin(message?: string) {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name: 'Login', params: message ? { message } : undefined }] });
  }
}
