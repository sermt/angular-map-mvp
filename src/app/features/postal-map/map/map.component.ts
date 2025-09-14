import {
  Component,
  input,
  output,
  AfterViewInit,
  signal,
  computed,
  effect,
  DestroyRef,
  inject,
  viewChild,
  ElementRef,
  untracked,
  ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import * as L from "leaflet";
import { PostalCodeRow } from "../../../shared/interfaces/domain.interface";
import { CustomMarkersService } from "../../../shared/services/custom-markers.service";

interface MapMarker {
  marker: L.Marker;
  postalCode: PostalCodeRow;
  type: "postal";
}

interface CustomMapMarker {
  marker: L.Marker;
  customData: { id: string; lat: number; lon: number; name?: string };
  type: "custom";
}

type AllMapMarkers = MapMarker | CustomMapMarker;

@Component({
  selector: "map-view",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      #mapContainer
      class="h-full w-full"
      role="application"
      aria-label="Mapa de códigos postales"
      [attr.aria-busy]="!isMapInitialized()"
      [attr.aria-describedby]="hasData() ? 'map-description' : null"
      [attr.aria-live]="'polite'"
      tabindex="0"
    ></div>
    @if (!hasData()) {
    <div
      id="map-description"
      class="absolute inset-0 flex items-center justify-center bg-gray-50 text-gray-500"
      role="status"
      aria-live="polite"
    >
      <p>No hay datos de códigos postales para mostrar</p>
    </div>
    } @if (mapError()) {
    <div
      class="absolute inset-0 flex items-center justify-center bg-red-50 text-red-600"
      role="alert"
      aria-live="assertive"
    >
      <p>Error al cargar el mapa: {{ mapError() }}</p>
    </div>
    }
  `,
  styleUrls: ["./map.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapComponent implements AfterViewInit {
  private readonly customMarkersService = inject(CustomMarkersService);

  private static readonly MAP_CONFIG = {
    CENTER: [20.0, 0.0] as L.LatLngTuple,
    DEFAULT_ZOOM: 2,
    MAX_ZOOM: 18,
    MIN_ZOOM: 1,
    SINGLE_MARKER_ZOOM: 10,
    MULTI_MARKER_MAX_ZOOM: 15,
    BOUNDS_PADDING: [20, 20] as L.PointTuple,
    TILE_URL: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    ATTRIBUTION:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  } as const;

  private static readonly MARKER_STYLES = {
    NORMAL: {
      COLOR: "#2563eb",
      SIZE: 18,
      BORDER_WIDTH: 2,
      FONT_SIZE: 9,
    },
    HIGHLIGHTED: {
      COLOR: "#dc2626",
      SIZE: 24,
      BORDER_WIDTH: 3,
      FONT_SIZE: 11,
    },
    CUSTOM: {
      COLOR: "#059669",
      SIZE: 20,
      BORDER_WIDTH: 2,
      FONT_SIZE: 10,
      ICON: "📍",
    },
  } as const;

  readonly postalCodes = input<PostalCodeRow[]>([]);
  readonly highlightedId = input<string | null>(null);
  readonly allowCustomMarkers = input<boolean>(false);
  readonly customMarkers = input<
    Array<{ id: string; lat: number; lon: number; name?: string }>
  >([]);

  readonly markerFocus = output<string>();
  readonly customMarkerAdded = output<{
    lat: number;
    lon: number;
    id: string;
  }>();
  readonly customMarkerRemoved = output<string>();

  private readonly mapContainer =
    viewChild<ElementRef<HTMLDivElement>>("mapContainer");
  private readonly map = signal<L.Map | null>(null);
  private readonly markers = signal<AllMapMarkers[]>([]);
  private readonly destroyRef = inject(DestroyRef);
  readonly isMapInitialized = signal(false);
  private readonly _mapError = signal<string | null>(null);

  readonly mapError = this._mapError.asReadonly();

  private readonly eventListeners = new Map<string, (() => void)[]>();

  private isMobile(): boolean {
    if (typeof window === "undefined") return false;
    return (
      window.innerWidth <= 768 ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent
      )
    );
  }

  readonly hasData = computed(
    () => this.postalCodes().length > 0 || this.customMarkers().length > 0
  );

  readonly bounds = computed((): L.LatLngBounds | null => {
    const postalCodes = this.postalCodes();
    const postalCoordinates = postalCodes.map((c) => ({
      lat: c.lat,
      lon: c.lon,
    }));

    if (postalCoordinates.length === 0) return null;

    const lats = postalCoordinates.map((c) => c.lat);
    const lngs = postalCoordinates.map((c) => c.lon);

    return L.latLngBounds(
      [Math.min(...lats), Math.min(...lngs)] as L.LatLngTuple,
      [Math.max(...lats), Math.max(...lngs)] as L.LatLngTuple
    );
  });

  constructor() {
    effect(() => {
      this.postalCodes();
      this.customMarkers();
      this.highlightedId();

      if (this.isMapInitialized()) {
        untracked(() => {
          this.updateMarkers();
        });
      }
    });

    this.destroyRef.onDestroy(() => {
      this.cleanupMap();
      this.cleanupEventListeners();
    });
  }

  ngAfterViewInit(): void {
    queueMicrotask(() => {
      this.initializeMap();
    });
  }

  private initializeMap(): void {
    const container = this.mapContainer();
    if (!container?.nativeElement) {
      const errorMsg = "Contenedor del mapa no encontrado";
      this._mapError.set(errorMsg);
      console.error(errorMsg);
      return;
    }

    try {
      const leafletMap = L.map(container.nativeElement, {
        center: MapComponent.MAP_CONFIG.CENTER,
        zoom: MapComponent.MAP_CONFIG.DEFAULT_ZOOM,
        zoomControl: true,
        attributionControl: true,
        preferCanvas: true,
      });

      L.tileLayer(MapComponent.MAP_CONFIG.TILE_URL, {
        attribution: MapComponent.MAP_CONFIG.ATTRIBUTION,
        maxZoom: MapComponent.MAP_CONFIG.MAX_ZOOM,
        minZoom: MapComponent.MAP_CONFIG.MIN_ZOOM,
        crossOrigin: true,
      }).addTo(leafletMap);

      this.map.set(leafletMap);
      this.isMapInitialized.set(true);
      this._mapError.set(null);

      this.updateMarkers();
      this.setupMapEvents(leafletMap);
    } catch (error) {
      const errorMsg = `Error inicializando mapa: ${
        error instanceof Error ? error.message : "Error desconocido"
      }`;
      this._mapError.set(errorMsg);
      console.error(errorMsg, error);
    }
  }

  private setupMapEvents(map: L.Map): void {
    if (!this.allowCustomMarkers()) return;

    const contextMenuHandler = (e: L.LeafletMouseEvent) => {
      e.originalEvent.preventDefault();
      L.DomEvent.stopPropagation(e);
      this.closeAllPopups();
      this.addCustomMarker(e.latlng.lat, e.latlng.lng);
    };

    // Para móvil: long press (1 segundo) para crear custom marker
    let longPressTimer: number | null = null;
    let longPressLocation: L.LatLng | null = null;
    
    const startLongPress = (e: L.LeafletMouseEvent) => {
      if (this.isMobile()) {
        longPressLocation = e.latlng;
        longPressTimer = window.setTimeout(() => {
          if (longPressLocation) {
            this.closeAllPopups();
            this.addCustomMarker(longPressLocation.lat, longPressLocation.lng);
            longPressLocation = null;
          }
        }, 1000); // 1 segundo para long press
      }
    };

    const cancelLongPress = () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
        longPressLocation = null;
      }
    };

    const mouseMoveHandler = () => {
      if (this.allowCustomMarkers()) {
        map.getContainer().style.cursor = "crosshair";
      }
    };

    const mouseOutHandler = () => {
      map.getContainer().style.cursor = "";
    };

    const clickHandler = (e: L.LeafletMouseEvent) => {
      // En móvil, iniciar long press
      if (this.isMobile()) {
        startLongPress(e);
      }

      setTimeout(() => {
        this.closeAllPopups();
      }, 50);
    };

    const doubleClickHandler = (e: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(e.originalEvent);
      L.DomEvent.preventDefault(e.originalEvent);
    };

    // En desktop: contextmenu, en móvil: click con long press
    if (!this.isMobile()) {
      map.on("contextmenu", contextMenuHandler);
    }
    
    map.on("mousemove", mouseMoveHandler);
    map.on("mouseout", mouseOutHandler);
    map.on("click", clickHandler);
    map.on("dblclick", doubleClickHandler);

    // En móvil: cancelar long press si se mueve o levanta el dedo
    if (this.isMobile()) {
      map.on("mousemove", cancelLongPress);
      map.on("mouseup", cancelLongPress);
    }

    // Store event handlers for cleanup
    const cleanupFunctions = [
      () => map.off("mousemove", mouseMoveHandler),
      () => map.off("mouseout", mouseOutHandler),
      () => map.off("click", clickHandler),
      () => map.off("dblclick", doubleClickHandler),
    ];

    if (!this.isMobile()) {
      cleanupFunctions.push(() => map.off("contextmenu", contextMenuHandler));
    } else {
      cleanupFunctions.push(() => map.off("mousemove", cancelLongPress));
      cleanupFunctions.push(() => map.off("mouseup", cancelLongPress));
    }

    this.eventListeners.set("map", cleanupFunctions);
  }

  private updateMarkers(): void {
    const map = this.map();
    if (!map) return;

    this.clearMarkers();

    const codes = this.postalCodes();
    const customMarkers = this.customMarkers();
    const newMarkers: AllMapMarkers[] = [];

    codes.forEach((postalCode) => {
      try {
        const marker = L.marker(
          [postalCode.lat, postalCode.lon] as L.LatLngTuple,
          {
            icon: this.createPostalIcon(postalCode),
            riseOnHover: true,
            bubblingMouseEvents: false,
          }
        );

        marker.bindPopup(this.createPostalPopupContent(postalCode), {
          maxWidth: this.isMobile() ? 280 : 250,
          className: "custom-popup postal-marker-popup",
          closeButton: true,
          autoClose: false,
          closeOnClick: false,
          autoPan: false,
          keepInView: false,
        });

        marker.addTo(map);

        marker.on("click", (e) => {
          L.DomEvent.stopPropagation(e.originalEvent);
          L.DomEvent.preventDefault(e.originalEvent);

          const popup = marker.getPopup();
          const isCurrentlyOpen = popup?.isOpen();

          // Close all popups except the current one
          this.closeAllPopups(marker);

          if (!isCurrentlyOpen) {
            // Centrar el mapa en el marcador con transición suave
            this.centerMapOnMarker(marker);
            
            // Agregar sombra al mapa centrada en el marcador
            this.addMapShadow(marker);
            
            marker.openPopup();
          } else {
            // Quitar sombra si se cierra el popup
            this.removeMapShadow();
          }
        });

        if (!this.isMobile()) {
          marker.on("mouseover", (e) => {
            L.DomEvent.stopPropagation(e.originalEvent);
            marker.openPopup();
          });

          marker.on("mouseout", (e) => {
            L.DomEvent.stopPropagation(e.originalEvent);

            setTimeout(() => {
              const popup = marker.getPopup();
              if (popup && popup.isOpen()) {
                marker.closePopup();
              }
            }, 150);
          });
        }

        marker.on("popupopen", (e) => {
          const popup = marker.getPopup();
          const popupElement = popup?.getElement();
          if (popupElement) {
            const clickHandler = (clickEvent: Event) => {
              clickEvent.stopPropagation();
            };

            popupElement.addEventListener("click", clickHandler);

            // Store cleanup functions
            const markerId = `marker-${postalCode.id}`;
            this.eventListeners.set(markerId, [
              () => popupElement.removeEventListener("click", clickHandler),
            ]);
          }
        });

        marker.on("popupclose", (e) => {
          // Quitar sombra cuando se cierra el popup
          this.removeMapShadow();
        });

        newMarkers.push({ marker, postalCode, type: "postal" } as MapMarker);
      } catch (error) {
        console.warn(
          `Error creating marker for postal code ${postalCode.id}:`,
          error
        );
      }
    });

    customMarkers.forEach((customMarker) => {
      try {
        const marker = L.marker(
          [customMarker.lat, customMarker.lon] as L.LatLngTuple,
          {
            icon: this.createCustomIcon(customMarker),
            riseOnHover: true,
            bubblingMouseEvents: false,
          }
        );

        marker.bindPopup(this.createCustomPopupContent(customMarker), {
          maxWidth: this.isMobile() ? 280 : 250,
          className: "custom-popup custom-marker-popup",
          closeButton: true,
          autoClose: false,
          closeOnClick: false,
          autoPan: false,
          keepInView: false,
        });

        marker.addTo(map);

        // Click para abrir popup (tanto desktop como móvil)
        marker.on("click", (e) => {
          L.DomEvent.stopPropagation(e.originalEvent);
          L.DomEvent.preventDefault(e.originalEvent);

          const popup = marker.getPopup();
          const isCurrentlyOpen = popup?.isOpen();


          // Close all popups except the current one
          this.closeAllPopups(marker);

          if (!isCurrentlyOpen) {
            // Centrar el mapa en el marcador con transición suave
            this.centerMapOnMarker(marker);
            
            // Agregar sombra al mapa centrada en el marcador
            this.addMapShadow(marker);
            
            marker.openPopup();
          } else {
            // Quitar sombra si se cierra el popup
            this.removeMapShadow();
          }
        });

        // Click derecho para eliminar custom marker (desktop)
        if (!this.isMobile()) {
          marker.on("contextmenu", (e) => {
            L.DomEvent.stopPropagation(e.originalEvent);
            L.DomEvent.preventDefault(e.originalEvent);
            this.removeCustomMarker(customMarker.id);
          });
        }




        marker.on("popupopen", (e) => {
          const popup = marker.getPopup();
          const popupElement = popup?.getElement();
          if (popupElement) {
            const clickHandler = (clickEvent: Event) => {
              clickEvent.stopPropagation();
            };

            const removeMarkerHandler = (event: any) => {
              const markerId = event.detail;
              if (markerId === customMarker.id) {
                this.removeCustomMarker(markerId);
              }
            };

            popupElement.addEventListener("click", clickHandler);
            popupElement.addEventListener("removeMarker", removeMarkerHandler);

            // Store cleanup functions
            const markerId = `custom-marker-${customMarker.id}`;
            this.eventListeners.set(markerId, [
              () => popupElement.removeEventListener("click", clickHandler),
              () =>
                popupElement.removeEventListener(
                  "removeMarker",
                  removeMarkerHandler
                ),
            ]);
          }
        });

        marker.on("popupclose", (e) => {
          // Quitar sombra cuando se cierra el popup
          this.removeMapShadow();
        });

        newMarkers.push({
          marker,
          customData: customMarker,
          type: "custom",
        } as CustomMapMarker);
      } catch (error) {
        console.warn(`Error creating custom marker ${customMarker.id}:`, error);
      }
    });

    this.markers.set(newMarkers);
    this.fitMapToBounds();
  }


  private closeAllPopups(excludeMarker?: L.Marker): void {
    this.markers().forEach(({ marker }) => {
      if (marker === excludeMarker) return; // Skip the currently clicked marker
      const popup = marker.getPopup();
      if (popup?.isOpen()) {
        marker.closePopup();
      }
    });
  }


  private fitMapToBounds(): void {
    const map = this.map();
    const postalMarkers = this.markers().filter((m) => m.type === "postal");
    const customMarkers = this.markers().filter((m) => m.type === "custom");

    if (!map) return;

    try {
      if (postalMarkers.length > 0) {
        this.fitMapToPostalMarkers(postalMarkers);
      } else if (customMarkers.length > 0) {
        return;
      } else {
        map.setView(
          MapComponent.MAP_CONFIG.CENTER,
          MapComponent.MAP_CONFIG.DEFAULT_ZOOM,
          { animate: true }
        );
      }
    } catch (error) {
      console.warn("Error fitting map to bounds:", error);
    }
  }

  private fitMapToPostalMarkers(postalMarkers: MapMarker[]): void {
    const map = this.map();
    if (!map || postalMarkers.length === 0) return;

    try {
      if (postalMarkers.length === 1) {
        const postalCode = postalMarkers[0].postalCode;
        map.setView(
          [postalCode.lat, postalCode.lon] as L.LatLngTuple,
          MapComponent.MAP_CONFIG.SINGLE_MARKER_ZOOM,
          { animate: true }
        );
      } else {
        const bounds = L.latLngBounds(
          postalMarkers.map(
            (marker) =>
              [marker.postalCode.lat, marker.postalCode.lon] as L.LatLngTuple
          )
        );

        map.fitBounds(bounds, {
          padding: MapComponent.MAP_CONFIG.BOUNDS_PADDING,
          maxZoom: MapComponent.MAP_CONFIG.MULTI_MARKER_MAX_ZOOM,
          animate: true,
        });
      }
    } catch (error) {
      console.warn("Error fitting map to postal markers:", error);
    }
  }

  private createPostalIcon(postalCode: PostalCodeRow): L.DivIcon {
    const isHighlighted = this.highlightedId() === postalCode.id;
    const style = isHighlighted
      ? MapComponent.MARKER_STYLES.HIGHLIGHTED
      : MapComponent.MARKER_STYLES.NORMAL;

    return L.divIcon({
      html: this.createPostalIconHtml(postalCode, style),
      className: `custom-marker ${isHighlighted ? "highlighted" : ""}`,
      iconSize: [style.SIZE, style.SIZE],
      iconAnchor: [style.SIZE / 2, style.SIZE / 2],
      popupAnchor: [0, -style.SIZE / 2],
    });
  }

  private createPostalIconHtml(
    postalCode: PostalCodeRow,
    style:
      | typeof MapComponent.MARKER_STYLES.NORMAL
      | typeof MapComponent.MARKER_STYLES.HIGHLIGHTED
  ): string {
    const postalPrefix = this.sanitizePostalCode(postalCode.postal);

    return `
      <div style="
        width: ${style.SIZE}px;
        height: ${style.SIZE}px;
        background-color: ${style.COLOR};
        border: ${style.BORDER_WIDTH}px solid white;
        border-radius: 50%;
        box-shadow: 0 3px 6px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: ${style.FONT_SIZE}px;
        font-weight: bold;
        color: white;
        transition: all 0.2s ease;
        cursor: pointer;
        font-family: system-ui, -apple-system, sans-serif;
      ">
        ${postalPrefix}
      </div>
    `;
  }

  private createCustomIcon(customMarker: {
    id: string;
    lat: number;
    lon: number;
    name?: string;
  }): L.DivIcon {
    const style = MapComponent.MARKER_STYLES.CUSTOM;

    return L.divIcon({
      html: `
        <div style="
          width: ${style.SIZE}px;
          height: ${style.SIZE}px;
          background-color: ${style.COLOR};
          border: ${style.BORDER_WIDTH}px solid white;
          border-radius: 50%;
          box-shadow: 0 3px 6px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: ${style.FONT_SIZE}px;
          font-weight: bold;
          color: white;
          transition: all 0.2s ease;
          cursor: pointer;
          font-family: system-ui, -apple-system, sans-serif;
        ">
          ${style.ICON}
        </div>
      `,
      className: "custom-marker user-marker",
      iconSize: [style.SIZE, style.SIZE],
      iconAnchor: [style.SIZE / 2, style.SIZE / 2],
      popupAnchor: [0, -style.SIZE / 2],
    });
  }

  private createPostalPopupContent(postalCode: PostalCodeRow): string {
    const placeName = this.sanitizePlaceName(postalCode.place);
    const coordinates = this.formatCoordinates(postalCode.lat, postalCode.lon);
    const isMobile = this.isMobile();

    return `
      <div class="p-3 min-w-0 ${isMobile ? "max-w-sm" : "max-w-xs"}">
        <header class="mb-3">
          <h3 class="font-bold text-blue-900 ${
            isMobile ? "text-xl" : "text-lg"
          } flex items-center gap-2" title="Código Postal">
            📮 ${this.escapeHtml(postalCode.postal)}
          </h3>
        </header>
        
        <main class="mb-3">
          <div class="${
            isMobile ? "text-sm" : "text-xs"
          } text-gray-500 space-y-2">
            <div class="mt-2 p-2 bg-blue-50 rounded ${
              isMobile ? "text-sm" : "text-xs"
            }">
              <span class="font-medium text-blue-700">📍 Información del código postal:</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">Lugar:</span>
              <span class="text-gray-600">${placeName}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">Latitud:</span>
              <span class="font-mono">${coordinates.lat}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">Longitud:</span>
              <span class="font-mono">${coordinates.lon}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">ID:</span>
              <span class="font-mono ${
                isMobile ? "text-sm" : "text-xs"
              }">${this.escapeHtml(postalCode.id)}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">País:</span>
              <span class="text-gray-600">${this.escapeHtml(
                postalCode.country
              )}</span>
            </div>
          </div>
        </main>
        
        <footer class="border-t pt-2">
          <div class="${isMobile ? "text-sm" : "text-xs"} text-gray-500">
            <span class="font-medium">🔍 ${
              isMobile
                ? "Toca para hacer zoom"
                : "Haz click para hacer zoom"
            }</span>
          </div>
        </footer>
      </div>
    `;
  }

  private createCustomPopupContent(customMarker: {
    id: string;
    lat: number;
    lon: number;
    name?: string;
  }): string {
    const name = this.escapeHtml(customMarker.name || "Marcador personalizado");
    const coordinates = this.formatCoordinates(
      customMarker.lat,
      customMarker.lon
    );
    const isMobile = this.isMobile();

    return `
      <div class="p-3 min-w-0 ${isMobile ? "max-w-sm" : "max-w-xs"}">
        <header class="mb-3">
          <h3 class="font-bold text-emerald-900 ${
            isMobile ? "text-xl" : "text-lg"
          } flex items-center gap-2" title="Marcador personalizado">
            📍 ${name}
          </h3>
        </header>
        
        <main class="mb-3">
          <div class="${
            isMobile ? "text-sm" : "text-xs"
          } text-gray-500 space-y-2">
            <div class="mt-2 p-2 bg-emerald-50 rounded ${
              isMobile ? "text-sm" : "text-xs"
            }">
              <span class="font-medium text-emerald-700">📍 Información del marcador personalizado:</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">Nombre:</span>
              <span class="text-gray-600">${name}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">Latitud:</span>
              <span class="font-mono">${coordinates.lat}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">Longitud:</span>
              <span class="font-mono">${coordinates.lon}</span>
            </div>
            
            <div class="flex justify-between">
              <span class="font-medium">ID:</span>
              <span class="font-mono ${
                isMobile ? "text-sm" : "text-xs"
              }">${customMarker.id.substring(0, 12)}...</span>
            </div>
          </div>
        </main>
        
        <footer class="border-t pt-2">
          <div class="flex justify-between items-center">
            <div class="${isMobile ? "text-sm" : "text-xs"} text-gray-500">
              <span class="font-medium">💡 ${
                isMobile ? "Marcador personalizado" : "Click derecho para eliminar"
              }</span>
            </div>
            ${
              isMobile && this.allowCustomMarkers()
                ? `
            <button 
              onclick="this.closest('.leaflet-popup').dispatchEvent(new CustomEvent('removeMarker', {detail: '${
                customMarker.id
              }'}))"
              class="${isMobile ? "text-sm" : "text-xs"} text-red-600 hover:text-red-800 font-medium"
              title="Eliminar marcador"
            >
              🗑️ Eliminar
            </button>
            `
                : ""
            }
          </div>
        </footer>
      </div>
    `;
  }

  private async addCustomMarker(lat: number, lon: number): Promise<void> {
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
      name: `Marcador ${timeString} - ${dateString}`,
      description: `Marcador creado el ${dateString} a las ${timeString}`,
    };

    try {
      const newMarker = await this.customMarkersService.addMarker(markerData);

      this.customMarkerAdded.emit({
        id: newMarker.id,
        lat,
        lon,
      });
    } catch (error) {
      console.error("Error agregando marcador personalizado:", error);
    }
  }

  private removeCustomMarker(markerId: string): void {
    this.customMarkersService.removeMarker(markerId);

    this.customMarkerRemoved.emit(markerId);
  }

  private sanitizePostalCode(postal: string): string {
    return postal?.substring(0, 2)?.toUpperCase() || "??";
  }

  private sanitizePlaceName(place: string | undefined | null): string {
    return this.escapeHtml(place?.trim() || "Sin nombre");
  }

  private formatCoordinates(lat: number, lon: number) {
    return {
      lat: lat.toFixed(4),
      lon: lon.toFixed(4),
    };
  }

  private escapeHtml(unsafe: string): string {
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  private clearMarkers(): void {
    const currentMarkers = this.markers();

    currentMarkers.forEach((markerData) => {
      try {
        // Clean up event listeners for this specific marker
        const markerId =
          markerData.type === "postal"
            ? `marker-${markerData.postalCode.id}`
            : `custom-marker-${markerData.customData.id}`;

        const cleanupFunctions = this.eventListeners.get(markerId);
        if (cleanupFunctions) {
          cleanupFunctions.forEach((cleanup) => {
            try {
              cleanup();
            } catch (error) {
              console.warn("Error cleaning up marker event listener:", error);
            }
          });
          this.eventListeners.delete(markerId);
        }

        markerData.marker.remove();
      } catch (error) {
        console.warn("Error removing marker:", error);
      }
    });

    this.markers.set([]);
  }

  private cleanupMap(): void {
    const map = this.map();
    if (map) {
      try {
        this.clearMarkers();
        this.cleanupEventListeners();
        map.off();
        map.remove();
      } catch (error) {
        console.warn("Error cleaning up map:", error);
      } finally {
        this.map.set(null);
        this.isMapInitialized.set(false);
      }
    }
  }

  private cleanupEventListeners(): void {
    this.eventListeners.forEach((cleanupFunctions) => {
      cleanupFunctions.forEach((cleanup) => {
        try {
          cleanup();
        } catch (error) {
          console.warn("Error cleaning up event listener:", error);
        }
      });
    });
    this.eventListeners.clear();
  }

  public focusOnPostalCode(postalCodeId: string): boolean {
    const marker = this.markers().find(
      (m) => m.type === "postal" && m.postalCode.id === postalCodeId
    );
    const map = this.map();

    if (marker && map && marker.type === "postal") {
      const { lat, lon } = marker.postalCode;

      this.closeAllPopups();

      map.setView(
        [lat, lon] as L.LatLngTuple,
        MapComponent.MAP_CONFIG.SINGLE_MARKER_ZOOM,
        { animate: true }
      );

      setTimeout(() => {
        marker.marker.openPopup();
      }, 300);

      return true;
    }

    return false;
  }

  public focusOnCustomMarker(customMarkerId: string): boolean {
    const marker = this.markers().find(
      (m) => m.type === "custom" && m.customData.id === customMarkerId
    );
    const map = this.map();

    if (marker && map && marker.type === "custom") {
      const { lat, lon } = marker.customData;

      this.closeAllPopups();

      map.setView(
        [lat, lon] as L.LatLngTuple,
        MapComponent.MAP_CONFIG.SINGLE_MARKER_ZOOM,
        { animate: true }
      );

      setTimeout(() => {
        marker.marker.openPopup();
      }, 300);

      return true;
    }

    return false;
  }

  public getMapInfo() {
    const postalMarkers = this.markers().filter(
      (m) => m.type === "postal"
    ).length;
    const customMarkers = this.markers().filter(
      (m) => m.type === "custom"
    ).length;

    return {
      isInitialized: this.isMapInitialized(),
      hasData: this.hasData(),
      totalMarkers: this.markers().length,
      postalMarkers,
      customMarkers,
      bounds: this.bounds(),
      hasError: this._mapError() !== null,
      error: this._mapError(),
      allowsCustomMarkers: this.allowCustomMarkers(),
    } as const;
  }

  public refreshMap(): void {
    const map = this.map();
    if (this.isMapInitialized() && map) {
      map.invalidateSize();
      this.updateMarkers();
    }
  }

  public resetView(): void {
    const map = this.map();
    if (map) {
      if (this.hasData()) {
        this.fitMapToBounds();
      } else {
        map.setView(
          MapComponent.MAP_CONFIG.CENTER,
          MapComponent.MAP_CONFIG.DEFAULT_ZOOM,
          { animate: true }
        );
      }
    }
  }

  public getCustomMarkers(): Array<{
    id: string;
    lat: number;
    lon: number;
    name?: string;
  }> {
    return this.markers()
      .filter((m) => m.type === "custom")
      .map((m) => m.customData);
  }

  public clearCustomMarkers(): void {
    const customMarkers = this.getCustomMarkers();
    customMarkers.forEach((marker) => {
      this.customMarkerRemoved.emit(marker.id);
    });
  }

  private centerMapOnMarker(marker: L.Marker): void {
    const map = this.map();
    if (!map) return;

    const latLng = marker.getLatLng();
    const currentZoom = map.getZoom();
    
    // Almacenar el zoom original para restaurarlo después
    (map as any).originalZoom = currentZoom;
    
    // Aumentar el zoom para un efecto más dramático
    const targetZoom = Math.min(currentZoom + 2, 18); // Máximo zoom 18
    
    // Centrar el mapa con zoom aumentado y transición suave
    map.setView(latLng, targetZoom, {
      animate: true,
      duration: 0.8,
      easeLinearity: 0.1
    });
  }

  private addMapShadow(marker: L.Marker): void {
    const map = this.map();
    if (!map) return;

    const mapContainer = map.getContainer();
    if (mapContainer) {
      // Obtener la posición del marcador en píxeles
      const markerLatLng = marker.getLatLng();
      const markerPoint = map.latLngToContainerPoint(markerLatLng);
      
      // Calcular el porcentaje de posición relativa al contenedor
      const containerRect = mapContainer.getBoundingClientRect();
      const xPercent = (markerPoint.x / containerRect.width) * 100;
      const yPercent = (markerPoint.y / containerRect.height) * 100;
      
      // Crear overlay de spotlight centrado en el marcador
      const overlay = document.createElement('div');
      overlay.id = 'map-spotlight-overlay';
      overlay.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: radial-gradient(circle at ${xPercent}% ${yPercent}%, transparent 33%, rgba(0, 0, 0, 0.6) 33%);
        pointer-events: none;
        z-index: 1000;
        transition: opacity 0.3s ease;
        opacity: 0;
      `;
      
      // Agregar el overlay al contenedor del mapa
      mapContainer.style.position = 'relative';
      mapContainer.appendChild(overlay);
      
      // Animar la aparición del overlay
      setTimeout(() => {
        overlay.style.opacity = '1';
      }, 10);
    }
  }

  private removeMapShadow(): void {
    const map = this.map();
    if (!map) return;

    const mapContainer = map.getContainer();
    if (mapContainer) {
      // Buscar y remover el overlay de spotlight
      const overlay = mapContainer.querySelector('#map-spotlight-overlay') as HTMLElement;
      if (overlay) {
        // Animar la desaparición del overlay
        overlay.style.opacity = '0';
        setTimeout(() => {
          if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
          }
        }, 300);
      }
    }

    // Restaurar el zoom original si existe
    const originalZoom = (map as any).originalZoom;
    if (originalZoom !== undefined) {
      const currentCenter = map.getCenter();
      map.setView(currentCenter, originalZoom, {
        animate: true,
        duration: 0.6,
        easeLinearity: 0.1
      });
      // Limpiar el zoom original almacenado
      delete (map as any).originalZoom;
    }
  }

}
