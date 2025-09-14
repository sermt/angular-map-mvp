export interface CountryOption {
  code: string;
  label: string;
  count: number;
}

export interface CityOption {
  name: string;
  count: number;
  region?: string;
}

export interface PostalCodeRow {
  id: string;
  country: string;
  postal: string;
  place?: string;
  region?: string;
  lat: number;
  lon: number;
}

export interface MapMarker {
  id: string;
  position: [number, number];
  postal: string;
  place?: string;
}

