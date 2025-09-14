import { Injectable, signal } from "@angular/core";

interface UIState {
  showGrid: boolean;
  showMap: boolean;
  showResults: boolean;
  showHistory: boolean;
  lastSelectedCountry: string | null;
}

@Injectable({
  providedIn: "root",
})
export class UIStateService {
  private readonly STORAGE_KEY = "app_ui_state";

  public readonly showGrid = signal<boolean>(true);
  public readonly showMap = signal<boolean>(true);
  public readonly showResults = signal<boolean>(true);
  public readonly showHistory = signal<boolean>(true);
  public readonly lastSelectedCountry = signal<string | null>(null);

  constructor() {
    this.loadState();
  }

  private loadState(): void {
    try {
      const savedState = localStorage.getItem(this.STORAGE_KEY);
      if (savedState) {
        const state: UIState = JSON.parse(savedState);
        this.showGrid.set(state.showGrid);
        this.showMap.set(state.showMap);
        this.showResults.set(state.showResults);
        this.showHistory.set(state.showHistory);
        this.lastSelectedCountry.set(state.lastSelectedCountry);
      }
    } catch {}
  }

  private saveState(): void {
    try {
      const state: UIState = {
        showGrid: this.showGrid(),
        showMap: this.showMap(),
        showResults: this.showResults(),
        showHistory: this.showHistory(),
        lastSelectedCountry: this.lastSelectedCountry(),
      };
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  public toggleGrid(): void {
    this.showGrid.update((value) => !value);
    this.saveState();
  }

  public toggleMap(): void {
    this.showMap.update((value) => !value);
    this.saveState();
  }

  public toggleResults(): void {
    this.showResults.update((value) => !value);
    this.saveState();
  }

  public toggleHistory(): void {
    this.showHistory.update((value) => !value);
    this.saveState();
  }

  public setLastSelectedCountry(countryCode: string | null): void {
    this.lastSelectedCountry.set(countryCode);
    this.saveState();
  }
}
