// Alerts and confirmations that work on the website as well as on phones.
// react-native's Alert.alert does nothing in a browser (react-native-web leaves it
// empty), so every error message used to vanish on the web version of the app.
import { Alert, Platform } from 'react-native';

export function showAlert(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

// asks "are you sure?" and resolves true only if the user confirms
export function confirmAction(title: string, message: string, confirmLabel = 'Delete'): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) }
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

// turns an axios error into the API's { error } message when there is one
export function errorMessage(err: any, fallback = 'Something went wrong. Please try again.'): string {
  return err?.response?.data?.error || (err?.message === 'Network Error' ? 'Could not reach the server. Check your connection.' : '') || fallback;
}
