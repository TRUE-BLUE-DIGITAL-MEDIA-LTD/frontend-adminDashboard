import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import type { RotaLocation, RotaShift } from "../../../models";
import { GetRotaShiftsService } from "../../../services/rota/shift";
import { UPCOMING_DAYS, addDays, mergeOwnShifts, todayIn, type OwnShift } from "./me.logic";

/**
 * The viewer's own shifts for the next 28 days, one request per location (today in THAT location's zone).
 * Same query key as useRotaShifts, so the cache is shared with the grid and every rota mutation refreshes it.
 */
export function useOwnShifts(locations: RotaLocation[], staffId: string | undefined) {
  const results = useQueries({
    queries: locations.map((l) => {
      const from = todayIn(l.timezone);
      const input = { locationId: l.id, from, to: addDays(from, UPCOMING_DAYS - 1) };
      return {
        queryKey: ["rota", "shifts", input],
        queryFn: (): Promise<RotaShift[]> => GetRotaShiftsService(input),
        enabled: !!staffId,
      };
    }),
  });
  const stamp = results.map((r) => r.dataUpdatedAt).join(",");
  const shifts: OwnShift[] = useMemo(
    () =>
      staffId
        ? mergeOwnShifts(
            locations.map((location, i) => ({ location, shifts: results[i]?.data ?? [] })),
            staffId,
            new Date().toISOString(),
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locations, staffId, stamp],
  );
  return {
    shifts,
    isLoading: !!staffId && results.some((r) => r.isLoading),
    error: results.some((r) => r.isError),
    refetch: () => results.forEach((r) => r.refetch()),
  };
}
