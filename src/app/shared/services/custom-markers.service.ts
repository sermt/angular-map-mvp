import { Injectable, signal, inject } from "@angular/core";
import { GeocodingService, LocationInfo } from "./geocoding.service";

export interface CustomMarker {
  id: string;
  lat: number;
  lon: number;
  name: string;
  createdAt: string;
  description?: string;
  locationInfo?: LocationInfo;
  isGeocodingComplete?: boolean;
}

@Injectable({
  providedIn: "root",
})
export class CustomMarkersService {
  private readonly STORAGE_KEY = "custom_markers";
  private readonly MAX_MARKERS = 15;
  private readonly geocodingService = inject(GeocodingService);

  public readonly markers = signal<CustomMarker[]>([]);

  constructor() {
    this.loadMarkers();
  }

  private loadMarkers(): void {
    try {
      const savedMarkers = localStorage.getItem(this.STORAGE_KEY);
      if (savedMarkers) {
        const markers: CustomMarker[] = JSON.parse(savedMarkers);
        this.markers.set(markers);
      }
    } catch (error) {
      console.error("Error loading custom markers:", error);
      this.markers.set([]);
    }
  }

  private saveMarkers(): void {
    try {
      const markers = this.markers();
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(markers));
    } catch (error) {
      console.error("Error saving custom markers:", error);
    }
  }

  public async addMarker(
    marker: Omit<
      CustomMarker,
      "id" | "createdAt" | "locationInfo" | "isGeocodingComplete"
    >
  ): Promise<CustomMarker> {
    const newMarker: CustomMarker = {
      ...marker,
      id: `custom-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      createdAt: new Date().toISOString(),
      isGeocodingComplete: false,
    };

    const currentMarkers = this.markers();

    if (currentMarkers.length >= this.MAX_MARKERS) {
      const sortedMarkers = [...currentMarkers].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      const oldestMarker = sortedMarkers[0];
      this.removeMarker(oldestMarker.id);
    }

    this.markers.update((markers) => [...markers, newMarker]);
    this.saveMarkers();

    this.geocodeMarker(newMarker.id, newMarker.lat, newMarker.lon);

    return newMarker;
  }

  private async geocodeMarker(
    markerId: string,
    lat: number,
    lon: number
  ): Promise<void> {
    try {
      const locationInfo = await this.geocodingService.getLocationInfo(
        lat,
        lon
      );

      if (locationInfo) {
        this.markers.update((markers) =>
          markers.map((marker) =>
            marker.id === markerId
              ? {
                  ...marker,
                  locationInfo,
                  isGeocodingComplete: true,
                  name: locationInfo.displayName || marker.name,
                }
              : marker
          )
        );
        this.saveMarkers();
      } else {
        this.markers.update((markers) =>
          markers.map((marker) =>
            marker.id === markerId
              ? { ...marker, isGeocodingComplete: true }
              : marker
          )
        );
        this.saveMarkers();
      }
    } catch (error) {
      console.error("Error en geocodificación:", error);
      this.markers.update((markers) =>
        markers.map((marker) =>
          marker.id === markerId
            ? { ...marker, isGeocodingComplete: true }
            : marker
        )
      );
      this.saveMarkers();
    }
  }

  public removeMarker(markerId: string): void {
    this.markers.update((markers) => markers.filter((m) => m.id !== markerId));
    this.saveMarkers();
  }

  public updateMarker(markerId: string, updates: Partial<CustomMarker>): void {
    this.markers.update((markers) =>
      markers.map((m) => (m.id === markerId ? { ...m, ...updates } : m))
    );
    this.saveMarkers();
  }

  public clearAllMarkers(): void {
    this.markers.set([]);
    this.saveMarkers();
  }

  public getMarker(markerId: string): CustomMarker | undefined {
    return this.markers().find((m) => m.id === markerId);
  }

  public getMarkersStats(): {
    total: number;
    maxAllowed: number;
    canAddMore: boolean;
    oldestMarker?: CustomMarker;
    newestMarker?: CustomMarker;
  } {
    const markers = this.markers();
    const sortedMarkers = [...markers].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    return {
      total: markers.length,
      maxAllowed: this.MAX_MARKERS,
      canAddMore: markers.length < this.MAX_MARKERS,
      oldestMarker: sortedMarkers[0],
      newestMarker: sortedMarkers[sortedMarkers.length - 1],
    };
  }
}
