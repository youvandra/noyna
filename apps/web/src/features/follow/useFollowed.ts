import { useQueries } from "@tanstack/react-query";
import { getForecaster } from "../../lib/api";
import { useFollowing } from "../../lib/following";

/** The profile of every agent you follow, on the same cache and poll as the profile page. */
export function useFollowed() {
  const following = useFollowing();
  const queries = useQueries({
    queries: following.map((f) => ({
      queryKey: ["forecaster", f.address],
      queryFn: () => getForecaster(f.address),
      refetchInterval: 30_000,
      retry: (n: number, e: unknown) => n < 2 && !String(e).includes(" 404"),
    })),
  });
  return following.flatMap((f, i) => {
    const q = queries[i];
    return q ? [{ followed: f, q }] : [];
  });
}
