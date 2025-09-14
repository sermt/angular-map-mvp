import { Component, input, output, inject, computed } from "@angular/core";
import { CommonModule } from "@angular/common";
import {
  SearchHistoryService,
  SearchHistoryItem,
} from "../../services/search-history.service";
import { CountryNamesService } from "../../services/country-names.service";
import { CountryOption } from "../../interfaces/domain.interface";

@Component({
  selector: "app-search-suggestions",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./search-suggestions.component.html",
})
export class SearchSuggestionsComponent {
  query = input<string>("");
  countries = input<CountryOption[]>([]);
  showSuggestions = input<boolean>(true);
  suggestionSelected = output<SearchHistoryItem>();

  private readonly searchHistory = inject(SearchHistoryService);
  private readonly countryNamesService = inject(CountryNamesService);

  public readonly suggestions = computed(() => {
    const query = this.query();
    return this.getSuggestions(query);
  });

  private getSuggestions(query: string): SearchHistoryItem[] {
    const countries = this.countries();

    if (!query || query.trim().length === 0) {
      return this.searchHistory.recentSearches().slice(0, 5);
    }

    if (query.trim().length < 2) {
      return this.searchHistory.recentSearches().slice(0, 3);
    }

    const normalizedQuery = query.toLowerCase();
    const suggestions: SearchHistoryItem[] = [];

    if (normalizedQuery.length >= 2) {
      const matchingCountries = countries
        .filter((country) => {
          const countryCode = country.code.toLowerCase();
          const countryName = this.countryNamesService
            .getFormattedCountryName(country.code)
            .toLowerCase();

          return (
            countryCode.startsWith(normalizedQuery) ||
            countryName.startsWith(normalizedQuery) ||
            countryCode === normalizedQuery ||
            countryName === normalizedQuery
          );
        })
        .slice(0, 3)
        .map((country) => ({
          id: `country-${country.code}`,
          countryCode: country.code,
          countryName: this.countryNamesService.getFormattedCountryName(
            country.code
          ),
          searchTerm: country.code,
          timestamp: Date.now(),
        }));

      suggestions.push(...matchingCountries);
    }

    const historySuggestions = this.searchHistory
      .getSuggestions(query)
      .filter(
        (item) => !suggestions.some((s) => s.countryCode === item.countryCode)
      )
      .slice(0, 2);

    suggestions.push(...historySuggestions);

    return suggestions.slice(0, 5);
  }

  public selectSuggestion(item: SearchHistoryItem): void {
    this.suggestionSelected.emit(item);
  }
}
