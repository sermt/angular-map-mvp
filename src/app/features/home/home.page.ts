import { Component, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";

@Component({
  selector: "app-home-page",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./home.page.html",
})
export class HomePageComponent {
  private readonly router = inject(Router);

  navigateToMap(): void {
    this.router.navigate(["/map"]);
  }
}
