import { useEffect, useState } from 'react';
import { dateKey, dayStart, DAY } from '../lib/indiaTime';
export function useIndiaDay() {
  const [day, setDay] = useState(() => dateKey(Date.now()));
  useEffect(() => {
    const check = () => setDay(dateKey(Date.now()));
    const timer = setTimeout(check, Math.max(1, dayStart(day) + DAY - Date.now() + 50));
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [day]);
  return day;
}
