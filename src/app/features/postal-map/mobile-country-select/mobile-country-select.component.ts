import {
  Component,
  input,
  output,
  signal,
  computed,
  ChangeDetectionStrategy,
  inject,
  effect,
  OnInit,
  Renderer2,
  ElementRef,
  viewChild,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { ReactiveFormsModule, FormControl } from "@angular/forms";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { CountryOption } from "../../../shared/interfaces/domain.interface";
import { CountryNamesService } from "../../../shared/services/country-names.service";

@Component({
  selector: "mobile-country-select",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./mobile-country-select.component.html",
  styleUrls: ["./mobile-country-select.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileCountrySelectComponent implements OnInit {
  countries = input.required<CountryOption[]>();
  loading = input<boolean>(false);
  selectedCountryCode = input<string | null>(null);
  selected = output<string>();
  private readonly countryNamesService = inject(CountryNamesService);
  searchControl = new FormControl<string>("");
  countryControl = new FormControl<string>("");
  private readonly selectedCodeSignal = signal<string | null>(null);
  private readonly highlightedIndexSignal = signal<number>(-1);
  private readonly isOpenSignal = signal<boolean>(false);
  dropdownRef = viewChild<ElementRef>("#dropdown");
  buttonRef = viewChild<ElementRef>("dropdownButton");
  private readonly renderer = inject(Renderer2);

  public readonly selectedCode = this.selectedCodeSignal.asReadonly();
  public readonly highlightedIndex = this.highlightedIndexSignal.asReadonly();
  public readonly isOpen = this.isOpenSignal.asReadonly();

  public readonly filtered = computed((): CountryOption[] => {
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
    return !this.loading() && this.selectedCode() !== null;
  });

  constructor() {
    effect(() => {
      const isLoading = this.loading();
      if (isLoading) {
        this.countryControl.disable();
      } else {
        this.countryControl.enable();
      }
    });

    effect(
      () => {
        const externalCode = this.selectedCountryCode();
        if (externalCode) {
          this.selectedCodeSignal.set(externalCode);
          this.countryControl.setValue(externalCode, { emitEvent: false });
        }
      },
      { allowSignalWrites: true }
    );

    this.countryControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => {
        if (value) {
          this.selectedCodeSignal.set(value);
          this.selected.emit(value);
        }
      });
  }

  ngOnInit(): void {
    const button = this.buttonRef();
    if (button) {
      this.renderer.listen(button.nativeElement, 'click', (event: Event) => {
        event.preventDefault();
        event.stopPropagation();
        this.toggleDropdown();
      });
      
      this.renderer.listen(button.nativeElement, 'touchstart', (event: Event) => {
        event.preventDefault();
        event.stopPropagation();
        this.toggleDropdown();
      });
      
      this.renderer.listen(button.nativeElement, 'mousedown', (event: Event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      
      this.renderer.listen(button.nativeElement, 'mouseenter', (event: Event) => {
        if (!this.isOpen()) {
          this.isOpenSignal.set(true);
        }
      });
    }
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
          this.isOpenSignal.set(false);
        }
        break;
      case "Escape":
        event.preventDefault();
        this.searchControl.setValue("");
        this.selectedCodeSignal.set(null);
        this.highlightedIndexSignal.set(-1);
        this.isOpenSignal.set(false);
        break;
      case "Tab":
        // Allow default tab behavior but close dropdown
        this.isOpenSignal.set(false);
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
    this.isOpenSignal.set(false);
    this.selected.emit(code);
  }


  public onFocusOut(event: FocusEvent): void {
    // Only close if focus is moving outside the component
    const relatedTarget = event.relatedTarget as HTMLElement;
    const currentTarget = event.currentTarget as HTMLElement;

    if (!currentTarget.contains(relatedTarget)) {
      this.isOpenSignal.set(false);
    }
  }

  public getSelectedCountry(): CountryOption | null {
    const code = this.selectedCode();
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

  public toggleDropdown(): void {
    this.isOpenSignal.update((open) => !open);
  }


  public getCountryCount(countryCode: string): number {
    const country = this.countries().find((c) => c.code === countryCode);
    return country?.count || 0;
  }

  public onTouchStart(event: Event): void {
    const target = event.target as HTMLElement;
    target.classList.add("touch-active");
  }

  public onTouchEnd(event: Event): void {
    const target = event.target as HTMLElement;
    target.classList.remove("touch-active");
  }

  public onMouseEnter(event: Event): void {
    const target = event.target as HTMLElement;
    target.classList.add("hover-active");
  }

  public onMouseLeave(event: Event): void {
    const target = event.target as HTMLElement;
    target.classList.remove("hover-active");
  }
}
