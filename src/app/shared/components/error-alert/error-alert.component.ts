import { Component, input, output } from "@angular/core";
import { CommonModule } from "@angular/common";
import { AppError } from "../../services/error-handler.service";

@Component({
  selector: "app-error-alert",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./error-alert.component.html",
})
export class ErrorAlertComponent {
  error = input<AppError | null>(null);
  dismiss = output<void>();

  onDismiss() {
    this.dismiss.emit();
  }

  getErrorClass(): string {
    const error = this.error();
    if (!error) return "";

    switch (error.type) {
      case "network":
        return "border-orange-200 bg-orange-50";
      case "api":
        return "border-red-200 bg-red-50";
      case "validation":
        return "border-yellow-200 bg-yellow-50";
      default:
        return "border-gray-200 bg-gray-50";
    }
  }

  getErrorTitle(): string {
    const error = this.error();
    if (!error) return "";

    switch (error.type) {
      case "network":
        return "Error de conexión";
      case "api":
        return "Error de API";
      case "validation":
        return "Error de validación";
      default:
        return "Error";
    }
  }
}
