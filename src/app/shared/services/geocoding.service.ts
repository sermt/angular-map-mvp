import { Injectable, signal } from "@angular/core";

export interface LocationInfo {
  name?: string;
  displayName?: string;
  address?: {
    houseNumber?: string;
    road?: string;
    city?: string;
    state?: string;
    country?: string;
    postcode?: string;
    countryCode?: string;
  };
  placeType?: string;
  importance?: number;
  error?: string;
}

@Injectable({
  providedIn: "root",
})
export class GeocodingService {
  private readonly NOMINATIM_BASE_URL =
    "https://nominatim.openstreetmap.org/reverse";
  private readonly REQUEST_DELAY = 1000;
  private lastRequestTime = 0;

  public readonly isLoading = signal<boolean>(false);
  public readonly lastError = signal<string | null>(null);

  public async getLocationInfo(
    lat: number,
    lon: number
  ): Promise<LocationInfo | null> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    if (timeSinceLastRequest < this.REQUEST_DELAY) {
      await new Promise((resolve) =>
        setTimeout(resolve, this.REQUEST_DELAY - timeSinceLastRequest)
      );
    }

    this.isLoading.set(true);
    this.lastError.set(null);
    this.lastRequestTime = Date.now();

    try {
      const params = new URLSearchParams({
        format: "json",
        lat: lat.toString(),
        lon: lon.toString(),
        zoom: "18",
        addressdetails: "1",
        "accept-language": "es,en",
      });

      const url = `${this.NOMINATIM_BASE_URL}?${params}`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "User-Agent": "Angular-Postal-Map/1.0 (Educational Project)",
          Accept: "application/json",
        },
        mode: "cors",
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data || data.error) {
        throw new Error(
          data?.error || "No se pudo obtener información de la ubicación"
        );
      }

      const locationInfo: LocationInfo = {
        name: data.display_name,
        displayName: this.formatDisplayName(data),
        address: {
          houseNumber: data.address?.house_number,
          road: data.address?.road,
          city:
            data.address?.city || data.address?.town || data.address?.village,
          state: data.address?.state,
          country: data.address?.country,
          postcode: data.address?.postcode,
          countryCode: data.address?.country_code?.toUpperCase(),
        },
        placeType: data.type,
        importance: data.importance,
      };

      return locationInfo;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Error desconocido";
      this.lastError.set(errorMessage);
      console.error("❌ Error en geocodificación inversa:", error);

      return this.createFallbackLocationInfo(lat, lon);
    } finally {
      this.isLoading.set(false);
    }
  }

  private createFallbackLocationInfo(lat: number, lon: number): LocationInfo {
    return {
      name: `Ubicación ${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      displayName: `Coordenadas: ${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      address: {
        country: "Ubicación desconocida",
      },
      placeType: "coordinate",
      error: "Información limitada - API no disponible",
    };
  }

  private formatDisplayName(data: any): string {
    const address = data.address;
    if (!address) return data.display_name || "Ubicación desconocida";

    const parts: string[] = [];

    if (address.house_number && address.road) {
      parts.push(`${address.road} ${address.house_number}`);
    } else if (address.road) {
      parts.push(address.road);
    }

    if (address.city || address.town || address.village) {
      parts.push(address.city || address.town || address.village);
    }

    if (address.state) {
      parts.push(address.state);
    }

    if (address.country) {
      parts.push(address.country);
    }

    return parts.length > 0
      ? parts.join(", ")
      : data.display_name || "Ubicación desconocida";
  }

  public async getBasicLocationInfo(
    lat: number,
    lon: number
  ): Promise<{
    city?: string;
    country?: string;
    countryCode?: string;
    displayName?: string;
  } | null> {
    const fullInfo = await this.getLocationInfo(lat, lon);
    if (!fullInfo) return null;

    return {
      city: fullInfo.address?.city,
      country: fullInfo.address?.country,
      countryCode: fullInfo.address?.countryCode,
      displayName: fullInfo.displayName,
    };
  }

  public async isServiceAvailable(): Promise<boolean> {
    try {
      const testInfo = await this.getLocationInfo(40.4168, -3.7038);
      return testInfo !== null;
    } catch {
      return false;
    }
  }
}
