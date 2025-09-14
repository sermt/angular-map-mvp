import { Injectable, signal } from "@angular/core";

export interface AppError {
  id: string;
  message: string;
  type: "api" | "validation" | "network" | "unknown";
  timestamp: Date;
  details?: any;
}

@Injectable({
  providedIn: "root",
})
export class ErrorHandlerService {
  private readonly errors = signal<AppError[]>([]);

  getErrors() {
    return this.errors.asReadonly();
  }

  addError(message: string, type: AppError["type"] = "unknown", details?: any) {
    const error: AppError = {
      id: this.generateId(),
      message,
      type,
      timestamp: new Date(),
      details,
    };

    this.errors.update((errors) => [...errors, error]);

    setTimeout(() => {
      this.removeError(error.id);
    }, 10000);
  }

  removeError(id: string) {
    this.errors.update((errors) => errors.filter((e) => e.id !== id));
  }

  clearErrors() {
    this.errors.set([]);
  }

  handleApiError(error: any, context: string) {
    let message = "Error de conexión";
    let type: AppError["type"] = "api";

    if (error.status === 0) {
      message = "Sin conexión a internet";
      type = "network";
    } else if (error.status === 404) {
      message = "Recurso no encontrado";
    } else if (error.status >= 500) {
      message = "Error del servidor";
    } else if (error.status >= 400) {
      message = "Error en la solicitud";
    }

    this.addError(`${context}: ${message}`, type, {
      status: error.status,
      statusText: error.statusText,
      url: error.url,
    });
  }

  private generateId(): string {
    return Math.random().toString(36).substring(2, 11);
  }
}
