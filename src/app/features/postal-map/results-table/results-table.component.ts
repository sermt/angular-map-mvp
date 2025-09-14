import { Component, input, output, signal, computed } from "@angular/core";
import { CommonModule } from "@angular/common";
import { PostalCodeRow } from "../../../shared/interfaces/domain.interface";

@Component({
  selector: "results-table",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./results-table.component.html",
  styleUrl: "./results-table.component.scss",
})
export class ResultsTableComponent {
  rows = input.required<PostalCodeRow[]>();
  highlightId = input<string | null>(null);

  hoverRow = output<string | null>();
  gotoOnMap = output<string>();

  q = signal<string>("");

  public readonly filtered = computed((): PostalCodeRow[] => {
    const query = this.q().trim().toUpperCase();
    const rowsData = this.rows();

    if (!query) {
      return rowsData;
    }

    return rowsData.filter(
      (row: PostalCodeRow) =>
        row.postal.toUpperCase().includes(query) ||
        row.place?.toUpperCase().includes(query)
    );
  });

  public readonly hasResults = computed((): boolean => {
    return this.filtered().length > 0;
  });

  public readonly totalCount = computed((): number => {
    return this.rows().length;
  });

  public readonly filteredCount = computed((): number => {
    return this.filtered().length;
  });

  public onSearchChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.q.set(target.value);
  }

  public onRowHover(id: string | null): void {
    this.hoverRow.emit(id);
  }

  public onGotoMap(id: string): void {
    this.gotoOnMap.emit(id);
  }

  public clearSearch(): void {
    this.q.set("");
  }

  public getRowClasses(row: PostalCodeRow): string {
    const baseClasses = "hover:bg-gray-50 transition-colors";
    const highlightClasses =
      this.highlightId() === row.id
        ? "bg-blue-50 border-l-4 border-l-blue-500"
        : "";
    return `${baseClasses} ${highlightClasses}`;
  }

  public trackByPostalCode(index: number, item: PostalCodeRow): string {
    return item.id;
  }
}
