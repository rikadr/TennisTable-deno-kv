import { useState } from "react";
import { storageKey } from "../client/tenant/tenant";

export function useLocalStorage(key: string, initialValue: string) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(storageKey(key));
      return item ? item : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  const setValue = (value: string) => {
    try {
      setStoredValue(value);
      window.localStorage.setItem(storageKey(key), value);
    } catch (error) {
      console.error(error);
    }
  };

  return [storedValue, setValue] as const;
}
