import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api";

export const ADMIN_GROUPS_KEY = ["acp-groups-list"] as const;

/**
 * Every group, with its permissions: one key for the whole ACP, so a page that lists
 * groups reuses what the last one fetched, and a change shows on all of them.
 * Callers name the fields they read.
 */
export function useAdminGroups<T>(options: { enabled?: boolean } = {}) {
  return useQuery<T[]>({
    queryKey: ADMIN_GROUPS_KEY,
    queryFn: () => api.get<T[]>("/admin/groups"),
    staleTime: 60_000,
    enabled: options.enabled,
  });
}
