export interface ApiResponse<T> {
  results: T[];
  total_count: number;
}

export interface CountryFacet {
  name: string;
  facets: Array<{
    value: string;
    count: number;
  }>;
}

export interface CountriesApiResponse {
  facets: CountryFacet[];
}

export interface PostalCodeRecord {
  country_code: string;
  postal_code: string;
  place_name?: string;
  admin_name1?: string;
  latitude: number;
  longitude: number;
}

export interface PostalCodesApiResponse {
  results: PostalCodeRecord[];
  total_count: number;
}

