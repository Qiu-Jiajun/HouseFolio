export type WorkLocation = {
  id: string;
  name: string;
  addressHint: string;
  locationRef?: import("./map-location").MapLocationRef;
  note?: string;
  createdAt: string;
  updatedAt: string;
};
