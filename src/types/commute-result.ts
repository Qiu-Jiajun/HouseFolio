import type { LbsTravelMode, TransitDetails } from "@/lib/lbs/provider";

export type CommuteResultProvider = "amap" | "mock";

export interface StoredCommuteResult extends TransitDetails {
  id: string;
  listingId: string;
  anchorId?: string;
  anchorName: string;
  mode: LbsTravelMode;
  provider: CommuteResultProvider;
  isMock: boolean;
  durationMinutes: number;
  distanceMeters: number;
  summary: string;
  calculatedAt: string;
}

export interface SaveCommuteResultInput extends TransitDetails {
  listingId: string;
  anchorId?: string;
  anchorName: string;
  mode: LbsTravelMode;
  provider: CommuteResultProvider;
  isMock: boolean;
  durationMinutes: number;
  distanceMeters: number;
  summary: string;
}