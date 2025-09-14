import {
  Injectable,
  inject,
  signal,
  computed,
  DestroyRef,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { toSignal } from "@angular/core/rxjs-interop";
import { finalize, catchError} from "rxjs/operators";
import { of, BehaviorSubject, Observable } from "rxjs";
import {
  CountriesApiResponse,
  PostalCodesApiResponse,
} from "../../shared/interfaces/api.interface";
import { DataMapperService } from "../../shared/services/data-mapper.service";
import { ErrorHandlerService } from "../../shared/services/error-handler.service";
import {
  CountryOption,
  PostalCodeRow,
} from "../../shared/interfaces/domain.interface";

@Injectable({ providedIn: "root" })
export class ODSApi {
  private readonly http = inject(HttpClient);
  private readonly mapper = inject(DataMapperService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly BASE_URL =
    "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/geonames-postal-code";
  
  private readonly DEFAULT_LIMIT = 100;
  private readonly MIN_LIMIT = 1;
  private readonly MAX_LIMIT = 1000;

  private readonly countriesLoadingSubject = new BehaviorSubject<boolean>(
    false
  );
  private readonly postalCodesLoadingSubject = new BehaviorSubject<boolean>(
    false
  );

  private readonly countriesSubject = new BehaviorSubject<CountryOption[]>([]);
  private readonly postalCodesSubject = new BehaviorSubject<PostalCodeRow[]>(
    []
  );
  private readonly selectedCountrySubject = new BehaviorSubject<string | null>(
    null
  );
  public readonly countriesLoading = toSignal(
    this.countriesLoadingSubject.asObservable(),
    { initialValue: false }
  );

  public readonly postalCodesLoading = toSignal(
    this.postalCodesLoadingSubject.asObservable(),
    { initialValue: false }
  );

  public readonly countries = toSignal(this.countriesSubject.asObservable(), {
    initialValue: [],
  });

  public readonly postalCodes = toSignal(
    this.postalCodesSubject.asObservable(),
    {
      initialValue: [],
    }
  );

  public readonly selectedCountry = toSignal(
    this.selectedCountrySubject.asObservable(),
    { initialValue: null }
  );

  public readonly loading = computed(
    () => this.countriesLoading() || this.postalCodesLoading()
  );

  public readonly hasCountries = computed(() => this.countries().length > 0);
  public readonly hasPostalCodes = computed(
    () => this.postalCodes().length > 0
  );

  constructor() {
    this.loadCountries();
  }

  private loadCountries(): void {
    this.countriesLoadingSubject.next(true);

    const url = `${this.BASE_URL}/facets?facet=country_code`;

    this.http
      .get<CountriesApiResponse>(url)
      .pipe(
        catchError((error: HttpErrorResponse) =>
          this.handleError(error, "Cargando países")
        ),
        finalize(() => this.countriesLoadingSubject.next(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (data: CountriesApiResponse) => {
          const countries = this.mapper.mapCountriesResponse(data);
          this.countriesSubject.next(countries);
        },
        error: (error: HttpErrorResponse) => {
        },
      });
  }

  public loadPostalCodes(countryCode: string, limit: number = this.DEFAULT_LIMIT): void {
    if (!countryCode?.trim()) {
      console.warn('loadPostalCodes: countryCode is required');
      return;
    }

    if (limit < this.MIN_LIMIT || limit > this.MAX_LIMIT) {
      console.warn(`loadPostalCodes: limit must be between ${this.MIN_LIMIT} and ${this.MAX_LIMIT}`);
      limit = Math.max(this.MIN_LIMIT, Math.min(this.MAX_LIMIT, limit));
    }

    this.postalCodesLoadingSubject.next(true);
    this.selectedCountrySubject.next(countryCode);

    const url = `${this.BASE_URL}/records?refine=country_code:"${countryCode}"&limit=${limit}`;

    this.http
      .get<PostalCodesApiResponse>(url)
      .pipe(
        catchError((error: HttpErrorResponse) =>
          this.handleError(error, `Cargando códigos postales de ${countryCode}`)
        ),
        finalize(() => this.postalCodesLoadingSubject.next(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (data: PostalCodesApiResponse) => {
          const postalCodes = this.mapper.mapPostalCodesResponse(data);
          this.postalCodesSubject.next(postalCodes);
        },
        error: (error: HttpErrorResponse) => {
        },
      });
  }

  public loadPostalCodesByCity(countryCode: string, cityName: string, limit: number = this.DEFAULT_LIMIT): void {
    if (!countryCode?.trim() || !cityName?.trim()) {
      console.warn('loadPostalCodesByCity: countryCode and cityName are required');
      return;
    }

    if (limit < this.MIN_LIMIT || limit > this.MAX_LIMIT) {
      console.warn(`loadPostalCodesByCity: limit must be between ${this.MIN_LIMIT} and ${this.MAX_LIMIT}`);
      limit = Math.max(this.MIN_LIMIT, Math.min(this.MAX_LIMIT, limit));
    }

    this.postalCodesLoadingSubject.next(true);
    this.selectedCountrySubject.next(countryCode);

    const url = `${this.BASE_URL}/records?refine=country_code:"${countryCode}"&refine=place_name:"${cityName}"&limit=${limit}`;

    this.http
      .get<PostalCodesApiResponse>(url)
      .pipe(
        catchError((error: HttpErrorResponse) =>
          this.handleError(error, `Cargando códigos postales de ${cityName}, ${countryCode}`)
        ),
        finalize(() => this.postalCodesLoadingSubject.next(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (data: PostalCodesApiResponse) => {
          const postalCodes = this.mapper.mapPostalCodesResponse(data);
          this.postalCodesSubject.next(postalCodes);
        },
        error: (error: HttpErrorResponse) => {
        },
      });
  }

  private handleError(
    error: HttpErrorResponse,
    context: string
  ): Observable<any> {
    this.errorHandler.handleApiError(error, context);

    if (context.includes("países")) {
      return of({ facets: [] });
    } else {
      return of({ results: [], total_count: 0 });
    }
  }

  public clearPostalCodes(): void {
    this.postalCodesSubject.next([]);
    this.selectedCountrySubject.next(null);
  }

  public getSelectedCountryCode(): string | null {
    return this.selectedCountry();
  }

  public isCountrySelected(): boolean {
    return this.selectedCountry() !== null;
  }

  public listCountries(): Observable<CountryOption[]> {
    return this.countriesSubject.asObservable();
  }

  public listByCountry(
    countryCode: string,
    limit: number = this.DEFAULT_LIMIT
  ): Observable<PostalCodeRow[]> {
    this.loadPostalCodes(countryCode, limit);
    return this.postalCodesSubject.asObservable();
  }
}
