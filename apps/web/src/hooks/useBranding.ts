import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { takeBootBranding } from "../lib/iconKit";

/** `/appearance/branding`, reusing the answer the icon kit already fetched on this load. */
export async function fetchBranding<T>(): Promise<T> {
  const boot = (await takeBootBranding()) as T | null;
  return boot ?? api.get<T>("/appearance/branding");
}

/** The site's logo and wordmark, as the header and the sign-in pages draw them. */
export function useBranding() {
  return useQuery<{ navbarUrl: string | null; iconUrl: string | null; logoText: string | null }>({
    queryKey: ["pub-branding"],
    queryFn:  () => fetchBranding(),
    staleTime: 300_000, // 5 min — branding rarely changes
  });
}
