import {
  Component,
  input,
  output,
  signal,
  computed,
  ChangeDetectionStrategy,
  inject,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { ReactiveFormsModule, FormControl } from "@angular/forms";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { CountryOption } from "../../../shared/interfaces/domain.interface";
import { CountryNamesService } from "../../../shared/services/country-names.service";

@Component({
  selector: "country-select",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./country-select.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountrySelectComponent {
  countries = input.required<CountryOption[]>();
  loading = input<boolean>(false);
  showSearchBar = input<boolean>(true);
  selectedCountryCode = input<string | null>(null);

  selected = output<string>();

  private readonly countryNamesService = inject(CountryNamesService);

  searchControl = new FormControl<string>("");

  private readonly selectedCodeSignal = signal<string | null>(null);
  private readonly highlightedIndexSignal = signal<number>(-1);

  public readonly selectedCode = this.selectedCodeSignal.asReadonly();
  public readonly highlightedIndex = this.highlightedIndexSignal.asReadonly();

  public readonly filtered = computed((): CountryOption[] => {
    if (!this.showSearchBar()) {
      return this.countries();
    }

    const query = this.searchControl.value?.trim().toUpperCase() || "";
    const countriesData = this.countries();

    if (!query) {
      return countriesData;
    }

    return countriesData.filter((c: CountryOption) => c.code.includes(query));
  });

  public readonly hasResults = computed((): boolean => {
    return this.filtered().length > 0;
  });

  public readonly canSubmit = computed((): boolean => {
    return (
      !this.loading() &&
      (this.selectedCode() !== null || this.selectedCountryCode() !== null)
    );
  });

  public readonly currentSelectedCode = computed((): string | null => {
    return this.showSearchBar()
      ? this.selectedCode()
      : this.selectedCountryCode();
  });

  constructor() {
    this.searchControl.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.highlightedIndexSignal.set(-1);
    });
  }

  public onKeyDown(event: KeyboardEvent): void {
    const filtered = this.filtered();

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        this.highlightedIndexSignal.set(
          Math.min(this.highlightedIndex() + 1, filtered.length - 1)
        );
        if (this.highlightedIndex() >= 0) {
          this.selectedCodeSignal.set(filtered[this.highlightedIndex()].code);
        }
        break;
      case "ArrowUp":
        event.preventDefault();
        this.highlightedIndexSignal.set(
          Math.max(this.highlightedIndex() - 1, -1)
        );
        if (this.highlightedIndex() >= 0) {
          this.selectedCodeSignal.set(filtered[this.highlightedIndex()].code);
        } else {
          this.selectedCodeSignal.set(null);
        }
        break;
      case "Enter":
        event.preventDefault();
        if (this.selectedCode()) {
          this.selected.emit(this.selectedCode()!);
        }
        break;
      case "Escape":
        this.searchControl.setValue("");
        this.selectedCodeSignal.set(null);
        this.highlightedIndexSignal.set(-1);
        break;
    }
  }

  public selectCountry(code: string): void {
    if (!code?.trim()) {
      return;
    }

    this.selectedCodeSignal.set(code);
    this.highlightedIndexSignal.set(
      this.filtered().findIndex((c: CountryOption) => c.code === code)
    );

    if (!this.showSearchBar()) {
      this.selected.emit(code);
    }
  }

  public getSelectedCountry(): CountryOption | null {
    const code = this.currentSelectedCode();
    if (!code) {
      return null;
    }

    const countriesData = this.countries();
    return (
      countriesData.find((country: CountryOption) => country.code === code) ||
      null
    );
  }

  public clearSelection(): void {
    this.searchControl.setValue("");
    this.selectedCodeSignal.set(null);
    this.highlightedIndexSignal.set(-1);
  }

  public getFormattedCountryName(countryCode: string): string {
    return this.countryNamesService.getFormattedCountryName(countryCode);
  }
}
