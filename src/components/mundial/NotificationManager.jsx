import { useEffect } from 'react';
import { matchesData } from '@/data/matchesData';

export function useMatchNotifications(participantName) {
  useEffect(() => {
    if (!participantName || !('Notification' in window)) return;

    // Request notification permission
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const checkMatches = () => {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinutes = now.getMinutes();
      const currentTimeInMinutes = currentHour * 60 + currentMinutes;

      matchesData.forEach((match) => {
        const [hours, mins] = match.time.split(':').map(Number);
        const matchTimeInMinutes = hours * 60 + mins;
        const notifyTimeInMinutes = matchTimeInMinutes - 30;

        // Check if we're within 1 minute window of notification time
        if (
          currentTimeInMinutes >= notifyTimeInMinutes &&
          currentTimeInMinutes < notifyTimeInMinutes + 1 &&
          Notification.permission === 'granted'
        ) {
          const notificationKey = `notified-${match.id}`;
          if (!localStorage.getItem(notificationKey)) {
            new Notification(`⚽ משחק עוד חצי שעה!`, {
              body: `${match.home} vs ${match.away} בשעה ${match.time}`,
              icon: '⚽',
            });
            localStorage.setItem(notificationKey, 'true');
          }
        }
      });
    };

    // Check every minute
    const interval = setInterval(checkMatches, 60000);
    checkMatches(); // Check immediately

    return () => clearInterval(interval);
  }, [participantName]);
}

export default function NotificationManager({ participantName }) {
  useMatchNotifications(participantName);
  return null;
}