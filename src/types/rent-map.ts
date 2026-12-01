import type { Listing } from "./listing";
import type { MapLocationRef } from "./map-location";

export type RentalType = "entire" | "shared" | "unknown";
export type RentSample = {
  id: string;
  title: string;
  rent: number;
  rentalType: RentalType;
  layout: string;
  area?: number;
  areaBasis?: "whole" | "room" | "unknown";
  district: string;
  addressHint: string;
  sourceUrl: string;
  observedAt: string;
  locationRef: MapLocationRef;
  isDemo?: boolean;
};
export type RentPoint = Omit<RentSample, "locationRef"> & {
  locationRef?: MapLocationRef;
  listingId?: Listing["id"];
};
export type MapTravelMode = "transit" | "driving";
export type MapCommute = {
  state: "ready" | "error";
  durationMinutes?: number;
  message?: string;
  isMock?: boolean;
};
export type RentGrid = {
  id: string;
  path: [number, number][];
  median: number;
  points: RentPoint[];
};
