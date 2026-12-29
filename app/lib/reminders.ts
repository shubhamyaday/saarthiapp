import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const canRemind = true;
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

/** Sets the one daily reminder, or clears it. Returns false if the user has not allowed notifications. */
export async function setReminder(time: string | null, title: string, body: string): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!time) return true;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('practice', { name: 'Daily practice', importance: Notifications.AndroidImportance.DEFAULT });
  let ok = (await Notifications.getPermissionsAsync()).granted;
  if (!ok) ok = (await Notifications.requestPermissionsAsync()).granted;
  if (!ok) return false;
  const [hour, minute] = time.split(':').map(Number);
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'practice' },
  });
  return true;
}
