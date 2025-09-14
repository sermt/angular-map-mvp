import { Injectable } from "@angular/core";
import { CountryOption, PostalCodeRow } from "../interfaces/domain.interface";
import {
  CountriesApiResponse,
  PostalCodesApiResponse,
} from "../interfaces/api.interface";

@Injectable({
  providedIn: "root",
})
export class DataMapperService {
  mapCountriesResponse(response: CountriesApiResponse): CountryOption[] {
    const countryCodeFacet = response.facets?.find(
      (f) => f.name === "country_code"
    );

    if (!countryCodeFacet?.facets) {
      return [];
    }

    return countryCodeFacet.facets
      .map((f) => ({
        code: f.value,
        label: f.value,
        count: f.count,
      }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }

  mapPostalCodesResponse(response: PostalCodesApiResponse): PostalCodeRow[] {
    const filtered = response.results.filter((r) => r.latitude && r.longitude);

    const mapped = filtered.map((r, index) => ({
      id: `${r.country_code}-${r.postal_code}-${index}`,
      country: r.country_code,
      postal: r.postal_code,
      place: r.place_name,
      region: r.admin_name1,
      lat: r.latitude,
      lon: r.longitude,
    }));

    return mapped;
  }
}
