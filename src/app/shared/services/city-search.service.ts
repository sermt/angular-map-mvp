import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, of } from 'rxjs';
import { CityOption } from '../interfaces/domain.interface';

@Injectable({
  providedIn: 'root'
})
export class CitySearchService {
  private readonly http = inject(HttpClient);
  
  private readonly API_BASE_URL = 'https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/geonames-postal-code';

  getCitiesByCountry(countryCode: string): Observable<CityOption[]> {
    if (!countryCode?.trim()) {
      return of([]);
    }

    const url = `${this.API_BASE_URL}/facets`;
    const params = {
      where: `country_code="${countryCode}"`,
      facet: 'place_name',
      limit: '1000'
    };

    return this.http.get<any>(url, { params }).pipe(
      map(response => {
        if (!response.facets || response.facets.length === 0) {
          return [];
        }

        const placeNameFacet = response.facets.find((facet: any) => 
          facet.name === 'place_name'
        );

        if (!placeNameFacet || !placeNameFacet.facets) {
          return [];
        }

        return placeNameFacet.facets
          .filter((facet: any) => facet.value && facet.value.trim() !== '')
          .map((facet: any) => ({
            name: facet.value,
            count: facet.count
          }))
          .sort((a: CityOption, b: CityOption) => a.name.localeCompare(b.name));
      }),
      catchError(error => {
        console.error('Error fetching cities:', error);
        return of([]);
      })
    );
  }

  searchCities(query: string, countryCode?: string): Observable<CityOption[]> {
    if (!query || query.trim().length < 2) {
      return of([]);
    }

    const url = `${this.API_BASE_URL}/records`;
    let whereClause = `place_name like "${query.trim()}*"`;
    
    if (countryCode) {
      whereClause += ` AND country_code="${countryCode}"`;
    }

    const params = {
      where: whereClause,
      select: 'place_name,admin_name1',
      group_by: 'place_name,admin_name1',
      limit: '50'
    };

    return this.http.get<any>(url, { params }).pipe(
      map(response => {
        if (!response.results || response.results.length === 0) {
          return [];
        }

        const cityMap = new Map<string, CityOption>();
        
        response.results.forEach((record: any) => {
          const cityName = record.place_name;
          if (cityName && cityName.trim() !== '') {
            if (cityMap.has(cityName)) {
              cityMap.get(cityName)!.count++;
            } else {
              cityMap.set(cityName, {
                name: cityName,
                count: 1,
                region: record.admin_name1
              });
            }
          }
        });

        return Array.from(cityMap.values())
          .sort((a, b) => a.name.localeCompare(b.name));
      }),
      catchError(error => {
        console.error('Error searching cities:', error);
        return of([]);
      })
    );
  }
}

