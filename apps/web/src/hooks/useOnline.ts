import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "./useAuth";

export interface OnlineUser { username: string; groupKey: string; badgeColor: string | null }
export interface OnlineData {
  total: number;
  users?: OnlineUser[];
  guests?: number;
  record?: { count: number; at: string } | null;
}

/**
 * Who is online: one key and one poll however many pieces of a page show it.
 *
 * ⚠ Only once sign-in has resolved: this poll is also how a GUEST is counted, and a
 * member whose token had not arrived yet would be counted as one.
 */
export function useOnline() {
  const { isLoading } = useAuth();
  return useQuery<OnlineData>({
    queryKey: ["online-count"],
    queryFn: () => api.get("/online"),
    refetchInterval: 60_000,
    placeholderData: { total: 0, users: [] },
    enabled: !isLoading,
  });
}
