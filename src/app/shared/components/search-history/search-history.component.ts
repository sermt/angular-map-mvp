import { Component, input, output, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import {
  SearchHistoryService,
  SearchHistoryItem,
} from "../../services/search-history.service";

@Component({
  selector: "app-search-history",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./search-history.component.html",
})
export class SearchHistoryComponent {
  showHistory = input<boolean>(true);
  searchSelected = output<SearchHistoryItem>();
  public readonly searchHistory = inject(SearchHistoryService);

  public selectSearch(item: SearchHistoryItem): void {
    this.searchSelected.emit(item);
  }

  public removeSearch(id: string, event: Event): void {
    event.stopPropagation();
    this.searchHistory.removeSearch(id);
  }

  public clearHistory(): void {
    this.searchHistory.clearHistory();
  }
}
