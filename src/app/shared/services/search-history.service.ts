import { Injectable, signal, computed } from "@angular/core";

export interface SearchHistoryItem {
  id: string;
  countryCode: string;
  countryName: string;
  timestamp: number;
  searchTerm: string;
}

@Injectable({
  providedIn: "root",
})
export class SearchHistoryService {
  private readonly STORAGE_KEY = "postal-map-search-history";
  private readonly MAX_HISTORY_ITEMS = 10;

  private readonly historySignal = signal<SearchHistoryItem[]>([]);

  public readonly history = this.historySignal.asReadonly();
  public readonly hasHistory = computed(() => this.history().length > 0);
  public readonly recentSearches = computed(() => this.history().slice(0, 5));

  constructor() {
    this.loadFromStorage();
  }

  public addSearch(
    countryCode: string,
    countryName: string,
    searchTerm: string
  ): void {
    if (!countryCode?.trim() || !countryName?.trim()) {
      return;
    }

    const newItem: SearchHistoryItem = {
      id: this.generateId(),
      countryCode: countryCode.trim(),
      countryName: countryName.trim(),
      timestamp: Date.now(),
      searchTerm: searchTerm?.trim() || countryCode,
    };

    const filteredHistory = this.history().filter(
      (item) => item.countryCode !== countryCode
    );

    const updatedHistory = [newItem, ...filteredHistory].slice(
      0,
      this.MAX_HISTORY_ITEMS
    );

    this.historySignal.set(updatedHistory);
    this.saveToStorage();
  }

  public removeSearch(id: string): void {
    if (!id?.trim()) {
      return;
    }

    const updatedHistory = this.history().filter((item) => item.id !== id);
    this.historySignal.set(updatedHistory);
    this.saveToStorage();
  }

  public clearHistory(): void {
    this.historySignal.set([]);
    this.saveToStorage();
  }

  public getRecentSearchForCountry(
    countryCode: string
  ): SearchHistoryItem | null {
    if (!countryCode?.trim()) {
      return null;
    }

    return (
      this.history().find((item) => item.countryCode === countryCode) || null
    );
  }

  public getSuggestions(query: string): SearchHistoryItem[] {
    if (!query?.trim()) {
      return this.recentSearches();
    }

    const normalizedQuery = query.trim().toLowerCase();
    return this.history()
      .filter(
        (item) =>
          item.countryCode.toLowerCase().includes(normalizedQuery) ||
          item.countryName.toLowerCase().includes(normalizedQuery) ||
          item.searchTerm.toLowerCase().includes(normalizedQuery)
      )
      .slice(0, 5);
  }

  public formatTimestamp(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) {
      return "Hace un momento";
    }

    if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `Hace ${minutes} min`;
    }

    if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `Hace ${hours}h`;
    }

    const days = Math.floor(diff / 86400000);
    return `Hace ${days} días`;
  }

  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as SearchHistoryItem[];
        const validHistory = parsed.filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.countryCode === "string" &&
            typeof item.countryName === "string" &&
            typeof item.timestamp === "number"
        );
        this.historySignal.set(validHistory);
      }
    } catch (error) {
      console.warn("Error loading search history from localStorage:", error);
      this.historySignal.set([]);
    }
  }

  private saveToStorage(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.history()));
    } catch (error) {
      console.warn("Error saving search history to localStorage:", error);
    }
  }

  private generateId(): string {
    return `search_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 11)}`;
  }
}
