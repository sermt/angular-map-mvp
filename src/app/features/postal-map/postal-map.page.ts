import { Component, inject, signal, computed, DestroyRef, effect } from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { ReactiveFormsModule, FormControl } from "@angular/forms";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { debounceTime, distinctUntilChanged } from "rxjs";
import { CountrySelectComponent } from "./country-select/country-select.component";
import { MobileCountrySelectComponent } from "./mobile-country-select/mobile-country-select.component";
import { CitySelectComponent } from "./city-select/city-select.component";
import { MapComponent } from "./map/map.component";
import { ResultsTableComponent } from "./results-table/results-table.component";
import { ErrorAlertComponent } from "../../shared/components/error-alert/error-alert.component";
import { LoadingSpinnerComponent } from "../../shared/components/loading-spinner/loading-spinner.component";
import { ODSApi } from "../../core/services/opendatasoft.api";
import {
  ErrorHandlerService,
  AppError,
} from "../../shared/services/error-handler.service";
import { CountryNamesService } from "../../shared/services/country-names.service";
import { CustomMarkersService } from "../../shared/services/custom-markers.service";
import {
  SearchHistoryService,
  SearchHistoryItem,
} from "../../shared/services/search-history.service";
import { UIStateService } from "../../shared/services/ui-state.service";
import { SearchHistoryComponent } from "../../shared/components/search-history/search-history.component";
import { SearchSuggestionsComponent } from "../../shared/components/search-suggestions/search-suggestions.component";
import { CityOption } from "../../shared/interfaces/domain.interface";

@Component({
  selector: "app-postal-map-page",
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CountrySelectComponent,
    MobileCountrySelectComponent,
    CitySelectComponent,
    MapComponent,
    ResultsTableComponent,
    ErrorAlertComponent,
    LoadingSpinnerComponent,
    SearchHistoryComponent,
    SearchSuggestionsComponent,
  ],
  templateUrl: "./postal-map.page.html",
})
export class PostalMapPage {
  private readonly router = inject(Router);
  public readonly api = inject(ODSApi);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly countryNamesService = inject(CountryNamesService);
  private readonly searchHistory = inject(SearchHistoryService);
  private readonly uiState = inject(UIStateService);
  private readonly customMarkersService = inject(CustomMarkersService);

  private readonly highlightIdSignal = signal<string | null>(null);
  private readonly selectedCountryCodeSignal = signal<string | null>(null);
  public readonly showSuggestionsSignal = signal<boolean>(false);
  public readonly searchControl = new FormControl<string>("");
  public readonly highlightId = this.highlightIdSignal.asReadonly();
  public readonly showGrid = this.uiState.showGrid.asReadonly();
  public readonly showMap = this.uiState.showMap.asReadonly();
  public readonly showResults = this.uiState.showResults.asReadonly();
  public readonly selectedCountryCode =
    this.selectedCountryCodeSignal.asReadonly();
  public readonly showSuggestions = this.showSuggestionsSignal.asReadonly();
  
  private readonly selectedCitySignal = signal<CityOption | null>(null);
  public readonly selectedCity = this.selectedCitySignal.asReadonly();
  public readonly showHistory = this.uiState.showHistory.asReadonly();
  public readonly customMarkers = this.customMarkersService.markers;
  public readonly markersStats = computed(() =>
    this.customMarkersService.getMarkersStats()
  );
  
  private readonly currentLocationMarkerId = signal<string | null>(null);
  public readonly isCurrentLocationShown = computed(() => 
    this.currentLocationMarkerId() !== null
  );
  public readonly currentError = computed((): AppError | null => {
    const errors = this.errorHandler.getErrors()();
    return errors.length > 0 ? errors[0] : null;
  });

  public readonly hasData = computed((): boolean => {
    return this.api.hasPostalCodes();
  });

  public readonly selectedCountry = computed((): string | null => {
    return this.api.getSelectedCountryCode();
  });

  public readonly filteredCountries = computed(() => {
    const query = this.searchControl.value?.trim().toUpperCase() || "";
    const countries = this.api.countries();

    if (!query) {
      return countries;
    }

    return countries.filter(
      (country) =>
        country.code.includes(query) ||
        this.countryNamesService
          .getFormattedCountryName(country.code)
          .toUpperCase()
          .includes(query)
    );
  });

  public readonly canSubmit = computed((): boolean => {
    return !this.api.countriesLoading() && this.selectedCountryCode() !== null;
  });

  public readonly getSelectedCountry = computed(() => {
    const code = this.selectedCountryCode();
    if (!code) {
      return null;
    }
    const countries = this.api.countries();
    return countries.find((country) => country.code === code) || null;
  });

  public readonly searchHistoryService = computed(() => this.searchHistory);

  constructor() {
    this.searchControl.valueChanges
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.selectedCountryCodeSignal.set(null);
        this.showSuggestionsSignal.set(true);
      });

    this.initializeCurrentLocationState();

    effect(() => {
      this.customMarkers();
      this.syncCurrentLocationState();
    });
  }

  private initializeCurrentLocationState(): void {
    this.syncCurrentLocationState();
  }

  private syncCurrentLocationState(): void {
    const markers = this.customMarkers();
    const currentMarkerId = this.currentLocationMarkerId();
    
    if (currentMarkerId) {
      const markerStillExists = markers.some(marker => marker.id === currentMarkerId);
      if (!markerStillExists) {
        this.currentLocationMarkerId.set(null);
        return;
      }
    }
    
    if (!currentMarkerId) {
      const currentLocationMarkers = markers.filter(marker => 
        marker.name === "Mi ubicación actual" || marker.name === "Ubicación por defecto"
      );
      
      if (currentLocationMarkers.length > 0) {
        const mostRecent = currentLocationMarkers.reduce((latest, current) => 
          new Date(current.createdAt) > new Date(latest.createdAt) ? current : latest
        );
        this.currentLocationMarkerId.set(mostRecent.id);
      }
    }
  }


  public onCountrySelected(countryCode: string): void {
    if (!countryCode?.trim()) {
      return;
    }

    try {
      this.selectedCountryCodeSignal.set(countryCode);
      this.uiState.setLastSelectedCountry(countryCode);
      const countryName =
        this.countryNamesService.getFormattedCountryName(countryCode);
      const searchTerm = this.searchControl.value || countryCode;
      this.searchHistory.addSearch(countryCode, countryName, searchTerm);
      this.api.loadPostalCodes(countryCode);
      this.clearHighlight();
      this.showSuggestionsSignal.set(false);
      
      this.selectedCitySignal.set(null);
    } catch (error) {
      console.error('Error selecting country:', error);
      this.errorHandler.addError('Error al seleccionar país', 'validation');
    }
  }

  public onCitySelected(city: CityOption): void {
    if (!city?.name?.trim() || !this.selectedCountryCode()) {
      return;
    }

    try {
      this.selectedCitySignal.set(city);
      this.api.loadPostalCodesByCity(this.selectedCountryCode()!, city.name);
      this.clearHighlight();
    } catch (error) {
      console.error('Error selecting city:', error);
      this.errorHandler.addError('Error al seleccionar ciudad', 'validation');
    }
  }

  public onCityCleared(): void {
    this.selectedCitySignal.set(null);
    if (this.selectedCountryCode()) {
      this.api.loadPostalCodes(this.selectedCountryCode()!);
    }
  }

  public onFocusMarker(id: string): void {
    if (!id?.trim()) {
      return;
    }

    this.setHighlight(id);
  }

  public onRowHover(id: string | null): void {
    this.setHighlight(id);
  }


  public async addCustomMarker(
    lat: number,
    lon: number,
    name?: string
  ): Promise<void> {
    const timestamp = new Date();
    const timeString = timestamp.toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const dateString = timestamp.toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    const markerData = {
      lat,
      lon,
      name: name || `Marcador ${timeString} - ${dateString}`,
      description: `Marcador creado el ${dateString} a las ${timeString}`,
    };

    try {
      await this.customMarkersService.addMarker(markerData);
    } catch (error) {
      console.error("Error agregando marcador personalizado:", error);
    }
  }

  public removeCustomMarker(markerId: string): void {
    this.customMarkersService.removeMarker(markerId);
    
    if (this.currentLocationMarkerId() === markerId) {
      this.currentLocationMarkerId.set(null);
    }
  }

  public clearCustomMarkers(): void {
    this.customMarkersService.clearAllMarkers();
    this.currentLocationMarkerId.set(null);
  }

  public toggleCurrentLocationMarker(): void {
    if (this.currentLocationMarkerId()) {
      this.removeCustomMarker(this.currentLocationMarkerId()!);
      this.currentLocationMarkerId.set(null);
      return;
    }

    if (!navigator.geolocation) {
      console.warn("Geolocation is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        this.addCurrentLocationMarkerWithCoords(lat, lon, "Mi ubicación actual");
      },
      (error) => {
        console.error("Error getting location:", error);
        this.addCurrentLocationMarkerWithCoords(40.4168, -3.7038, "Ubicación por defecto");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }

  private async addCurrentLocationMarkerWithCoords(lat: number, lon: number, name: string): Promise<void> {
    const timestamp = new Date();
    const timeString = timestamp.toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const dateString = timestamp.toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    const markerData = {
      lat,
      lon,
      name: name,
      description: `Ubicación actual obtenida el ${dateString} a las ${timeString}`,
    };

    try {
      const newMarker = await this.customMarkersService.addMarker(markerData);
      this.currentLocationMarkerId.set(newMarker.id);
    } catch (error) {
      console.error("Error agregando marcador de ubicación actual:", error);
    }
  }

  private setHighlight(id: string | null): void {
    this.highlightIdSignal.set(id);
  }

  private clearHighlight(): void {
    this.highlightIdSignal.set(null);
  }

  public dismissError(errorId: string): void {
    if (!errorId?.trim()) {
      return;
    }

    this.errorHandler.removeError(errorId);
  }

  public goBack(): void {
    this.router.navigate(["/"]).catch(() => {
    });
  }

  public refreshData(): void {
    const currentCountry = this.selectedCountry();
    if (currentCountry) {
      this.api.loadPostalCodes(currentCountry);
    }
  }

  public clearData(): void {
    this.api.clearPostalCodes();
    this.clearHighlight();
  }

  public toggleGrid(): void {
    this.uiState.toggleGrid();
  }

  public toggleMap(): void {
    this.uiState.toggleMap();
  }

  public toggleResults(): void {
    this.uiState.toggleResults();
  }

  public onKeyDown(event: KeyboardEvent): void {
    switch (event.key) {
      case "Enter":
        event.preventDefault();
        if (this.selectedCountryCode()) {
          this.onCountrySelected(this.selectedCountryCode()!);
        }
        break;
      case "Escape":
        this.searchControl.setValue("");
        this.selectedCountryCodeSignal.set(null);
        break;
    }
  }

  public selectCountry(countryCode: string): void {
    this.selectedCountryCodeSignal.set(countryCode);
  }

  public getFormattedCountryName(countryCode: string): string {
    return this.countryNamesService.getFormattedCountryName(countryCode);
  }

  public onHistoryItemSelected(item: SearchHistoryItem): void {
    this.searchControl.setValue(item.searchTerm);
    this.selectedCountryCodeSignal.set(item.countryCode);
    this.showSuggestionsSignal.set(false);

    this.onCountrySelected(item.countryCode);
  }

  public onSuggestionSelected(item: SearchHistoryItem): void {
    this.onHistoryItemSelected(item);
  }

  public toggleHistory(): void {
    this.uiState.toggleHistory();
  }

  public onSearchFocus(): void {
    this.showSuggestionsSignal.set(true);
  }

  public onSearchBlur(): void {
    setTimeout(() => this.showSuggestionsSignal.set(false), 300);
  }

}
