import { useQueries } from "@tanstack/react-query";
import { getForecaster, useHouseScores } from "../../lib/api";
import { type Followed, useFollowing } from "../../lib/following";

type Wanted = Pick<Followed, "address" | "name">;

/** The profile of each forecaster in `list`, on the same cache and poll as the profile page. */
function useProfiles<T extends Wanted>(list: T[]) {
  const queries = useQueries({
    queries: list.map((f) => ({
      queryKey: ["forecaster", f.address],
      queryFn: () => getForecaster(f.address),
      refetchInterval: 30_000,
      retry: (n: number, e: unknown) => n < 2 && !String(e).includes(" 404"),
    })),
  });
  return list.flatMap((f, i) => {
    const q = queries[i];
    return q ? [{ followed: f, q }] : [];
  });
}

/** The profile of every agent you follow. */
export function useFollowed() {
  return useProfiles(useFollowing());
}

/** The profile of every house agent, in scoreboard order. */
export function useAgentProfiles() {
  const rows = useHouseScores().data ?? [];
  return useProfiles(
    rows.filter((r) => r.kind === "house").map((r) => ({ address: r.address, name: r.name })),
  );
}
