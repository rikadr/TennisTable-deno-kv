import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "../../common/query-client";
import { platformApi } from "./platform-api";

const OFFICES_KEY = ["platform-offices"];

export function useOffices({ enabled = true } = {}) {
  return useQuery({ queryKey: OFFICES_KEY, queryFn: platformApi.getOffices, enabled, retry: false });
}

export const reloadOffices = () => queryClient.invalidateQueries({ queryKey: OFFICES_KEY });
export const resetOffices = () => queryClient.resetQueries({ queryKey: OFFICES_KEY });
export const forgetOffices = () => queryClient.removeQueries({ queryKey: OFFICES_KEY });

/** Shows its error on the page, and loads the offices again after each try. */
export function usePlatformMutation<T>(mutationFn: (value: T) => Promise<unknown>, onSuccess?: (value: T) => void) {
  return useMutation({
    mutationFn: async (value: T) => {
      try {
        await mutationFn(value);
      } finally {
        // After an error too: this shows the login form if the login is too old.
        await reloadOffices();
      }
    },
    throwOnError: false,
    onSuccess: (_, value) => onSuccess?.(value),
  });
}
