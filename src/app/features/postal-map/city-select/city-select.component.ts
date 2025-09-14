import { Component, input, output, signal, computed, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CitySearchService } from '../../../shared/services/city-search.service';
import { CityOption } from '../../../shared/interfaces/domain.interface';
import { Subject, debounceTime, distinctUntilChanged, switchMap, takeUntil } from 'rxjs';

@Component({
  selector: 'app-city-select',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="w-full">
      <label for="city-search" class="block text-sm font-medium text-gray-700 mb-2">
        Seleccionar Ciudad
      </label>
      
      <div class="relative">
        <input
          #cityInput
          id="city-search"
          type="text"
          [(ngModel)]="searchQuery"
          (input)="onSearchInput($event)"
          (focus)="onFocus()"
          (blur)="onBlur()"
          placeholder="Buscar ciudad..."
          class="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          [class.border-red-500]="hasError()"
          [disabled]="isDisabled()"
          aria-label="Buscar ciudad"
          autocomplete="off"
          role="combobox"
          aria-expanded="showDropdown()"
          aria-haspopup="listbox"
        />
        
        <div *ngIf="isLoading()" class="absolute right-3 top-1/2 transform -translate-y-1/2">
          <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
        </div>
      </div>

      <div 
        *ngIf="showDropdown() && cities().length > 0" 
        class="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto"
        role="listbox"
        aria-label="Lista de ciudades"
      >
        <div
          *ngFor="let city of cities(); trackBy: trackByCity"
          (click)="selectCity(city)"
          class="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
          role="option"
          [attr.aria-selected]="selectedCity()?.name === city.name"
        >
          <div class="flex justify-between items-center">
            <div>
              <div class="font-medium text-gray-900">{{ city.name }}</div>
              <div *ngIf="city.region" class="text-sm text-gray-500">{{ city.region }}</div>
            </div>
            <div class="text-sm text-gray-400">
              {{ city.count }} código{{ city.count !== 1 ? 's' : '' }}
            </div>
          </div>
        </div>
      </div>

      <div 
        *ngIf="showDropdown() && cities().length === 0 && !isLoading() && searchQuery.length > 0" 
        class="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg p-3 text-center text-gray-500"
      >
        No se encontraron ciudades
      </div>

      <div *ngIf="selectedCity()" class="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
        <div class="flex justify-between items-center">
          <div>
            <span class="font-medium text-blue-900">{{ selectedCity()!.name }}</span>
            <span *ngIf="selectedCity()!.region" class="text-blue-700 ml-2">({{ selectedCity()!.region }})</span>
          </div>
          <button
            (click)="clearSelection()"
            class="text-blue-600 hover:text-blue-800 text-sm"
          >
            ✕
          </button>
        </div>
      </div>

      <div *ngIf="hasError()" class="mt-1 text-sm text-red-600">
        {{ errorMessage() }}
      </div>
    </div>
  `,
  styles: [`
    :host {
      position: relative;
      display: block;
    }
  `]
})
export class CitySelectComponent implements OnInit, OnDestroy {
  private readonly citySearchService = inject(CitySearchService);
  private readonly destroy$ = new Subject<void>();
  private readonly searchSubject = new Subject<string>();

  readonly countryCode = input<string | null>(null);
  readonly disabled = input<boolean>(false);

  readonly citySelected = output<CityOption>();
  readonly cityCleared = output<void>();

  readonly searchQuery = signal<string>('');
  readonly cities = signal<CityOption[]>([]);
  readonly selectedCity = signal<CityOption | null>(null);
  readonly isLoading = signal<boolean>(false);
  readonly showDropdown = signal<boolean>(false);
  readonly hasError = signal<boolean>(false);
  readonly errorMessage = signal<string>('');

  readonly isDisabled = computed(() => this.disabled() || !this.countryCode());

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(query => {
        if (!query || query.length < 2) {
          return [];
        }
        
        this.isLoading.set(true);
        this.hasError.set(false);
        
        return this.citySearchService.searchCities(query, this.countryCode() || undefined);
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (cities) => {
        this.cities.set(cities);
        this.isLoading.set(false);
        this.showDropdown.set(true);
      },
      error: (error) => {
        console.error('Error in city search:', error);
        this.hasError.set(true);
        this.errorMessage.set('Error al buscar ciudades');
        this.isLoading.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const query = target.value.trim();
    this.searchQuery.set(query);
    
    if (query.length >= 2) {
      this.searchSubject.next(query);
    } else {
      this.cities.set([]);
      this.showDropdown.set(false);
    }
  }

  onFocus(): void {
    if (this.cities().length > 0) {
      this.showDropdown.set(true);
    }
  }

  onBlur(): void {
    setTimeout(() => {
      this.showDropdown.set(false);
    }, 200);
  }

  selectCity(city: CityOption): void {
    this.selectedCity.set(city);
    this.searchQuery.set(city.name);
    this.showDropdown.set(false);
    this.citySelected.emit(city);
  }

  clearSelection(): void {
    this.selectedCity.set(null);
    this.searchQuery.set('');
    this.cities.set([]);
    this.showDropdown.set(false);
    this.cityCleared.emit();
  }

  trackByCity(index: number, city: CityOption): string {
    return city.name;
  }
}

