import { useEffect, useState } from 'react';

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(initialValue);
  const [ready, setReady] = useState(false);
  const [savedAt, setSavedAt] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(key);
        setValue(raw ? JSON.parse(raw) : initialValue);
      } catch {
        setValue(initialValue);
      }
      setReady(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready) {
      return undefined;
    }

    const timer = setTimeout(() => {
      window.localStorage.setItem(key, JSON.stringify(value));
      setSavedAt(new Date());
    }, 500);

    return () => clearTimeout(timer);
  }, [key, value, ready]);

  return { value, setValue, ready, savedAt };
}
