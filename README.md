# Angular Postal Map

Una aplicación Angular moderna para visualizar códigos postales en un mapa interactivo usando datos de OpenDataSoft.

## 🚀 Características

- **Búsqueda de países**: Filtra países por código ISO2
- **Mapa interactivo**: Visualiza códigos postales con marcadores en Leaflet
- **Marcadores personalizados**: Agrega y elimina marcadores personalizados
- **Tabla de resultados**: Muestra códigos postales con filtrado
- **Interacción bidireccional**: Navega entre mapa y tabla
- **Responsive**: Optimizado para desktop y móvil
- **Arquitectura moderna**: Usando Angular Signals y Standalone Components
- **Manejo de errores robusto**: Sistema completo de manejo de errores
- **Accesibilidad completa**: ARIA, navegación por teclado y lectores de pantalla

## 🏗️ Arquitectura

```
src/
├── app/
│   ├── core/
│   │   └── services/
│   │       └── opendatasoft.api.ts      # Servicio API
│   ├── shared/
│   │   ├── components/
│   │   │   ├── error-alert.component.ts # Componente de errores
│   │   │   └── loading-spinner.component.ts # Spinner de carga
│   │   ├── interfaces/
│   │   │   ├── api.interface.ts         # Interfaces de API
│   │   │   └── domain.interface.ts      # Interfaces de dominio
│   │   └── services/
│   │       ├── data-mapper.service.ts   # Mapeo de datos
│   │       └── error-handler.service.ts # Manejo de errores
│   └── features/
│       └── postal-map/
│           ├── postal-map.page.ts       # Página principal
│           ├── country-select.component.ts
│           ├── map.component.ts
│           └── results-table.component.ts
```

## 📋 Prerrequisitos

- **Node.js**: Versión 18 o superior
- **npm**: Versión 9 o superior
- **Angular CLI**: Versión 18 o superior

## 🛠️ Instalación

### 1. Clonar el repositorio
```bash
git clone <repository-url>
cd angular-postal-map
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Instalar dependencias adicionales (opcional)
```bash
# Para testing e2e con Playwright
npx playwright install
```

## 🚀 Desarrollo

### Comandos disponibles

```bash
# Servidor de desarrollo (puerto 4200)
npm start
# o
ng serve

# Build para producción
npm run build
# o
ng build

# Build en modo watch (desarrollo)
npm run watch
# o
ng build --watch

# Linting
npm run lint
# o
ng lint

# Testing unitario
npm run test
# o
ng test

# Testing e2e
npm run e2e
# o
ng e2e
```

### Acceso a la aplicación

Una vez iniciado el servidor de desarrollo, la aplicación estará disponible en:
- **URL**: http://localhost:4200
- **Puerto**: 4200 (configurable)

## 🧪 Testing

La aplicación está preparada para testing con:
- **Arquitectura modular**: Fácil testing de componentes individuales
- **Servicios separados**: Lógica de negocio aislada y testeable
- **Interfaces tipadas**: Contratos claros para mocking
- **Inyección de dependencias**: Fácil reemplazo de servicios en tests

## ♿ Accesibilidad

La aplicación cumple con estándares de accesibilidad:
- **ARIA**: Roles, labels y estados para lectores de pantalla
- **Navegación por teclado**: Todos los elementos son accesibles con teclado
- **Contraste**: Colores con suficiente contraste
- **Semántica HTML**: Uso correcto de elementos semánticos
- **Estados de carga**: Feedback visual y auditivo para usuarios
- **Manejo de errores**: Mensajes claros y accesibles

## 🎯 Uso de la Aplicación

### Funcionalidades principales

1. **Buscar país**: 
   - Escribe el código ISO2 (ej: "ES", "FR", "MX")
   - Usa el filtro de búsqueda para encontrar países

2. **Seleccionar país**: 
   - Haz clic en el país deseado de la lista
   - El país se seleccionará automáticamente

3. **Cargar datos**: 
   - Haz clic en "Cargar registros" para obtener códigos postales
   - Los datos se cargarán desde la API de OpenDataSoft

4. **Explorar en el mapa**: 
   - Ve los marcadores de códigos postales en el mapa
   - Haz clic en los marcadores para ver información
   - **Desktop**: Click derecho para agregar marcadores personalizados
   - **Móvil**: Mantén presionado 1 segundo para agregar marcadores

5. **Explorar en la tabla**: 
   - Navega por la tabla de resultados
   - Filtra por ciudad o código postal
   - Haz clic en "Ver en mapa" para centrar en un marcador

6. **Marcadores personalizados**:
   - **Desktop**: Click derecho en el mapa para agregar
   - **Móvil**: Mantén presionado 1 segundo en el mapa
   - **Eliminar**: Click derecho (desktop) o botón "Eliminar" (móvil)

7. **Mi ubicación**:
   - Haz clic en el botón "Mi Ubicación" para agregar tu ubicación actual
   - El botón funciona como toggle (agregar/quitar)

## 🔧 Tecnologías y Dependencias

### Principales
- **Angular 18**: Framework principal con Standalone Components
- **TypeScript**: Lenguaje de programación
- **Leaflet**: Biblioteca de mapas interactivos
- **Tailwind CSS**: Framework de estilos CSS

### Dependencias principales
```json
{
  "dependencies": {
    "@angular/core": "^18.0.0",
    "@angular/common": "^18.0.0",
    "@angular/router": "^18.0.0",
    "@angular/forms": "^18.0.0",
    "leaflet": "^1.9.4",
    "rxjs": "^7.8.0"
  },
  "devDependencies": {
    "@angular/cli": "^18.0.0",
    "@angular-devkit/build-angular": "^18.0.0",
    "typescript": "^5.4.0",
    "tailwindcss": "^3.4.0"
  }
}
```

### Características técnicas
- **Angular Signals**: Estado reactivo moderno
- **Standalone Components**: Sin NgModules
- **OnPush Change Detection**: Optimización de rendimiento
- **RxJS**: Programación reactiva
- **Responsive Design**: Optimizado para móvil y desktop

## 📝 API

La aplicación consume la API de OpenDataSoft:
- **Países**: `https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/geonames-postal-code/facets`
- **Códigos postales**: `https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/geonames-postal-code/records`

## 🔧 Troubleshooting

### Problemas comunes

**Error de CORS en móvil**:
- Los marcadores personalizados en móvil usan información local para evitar errores de CORS
- Esto es normal y esperado

**Mapa no se carga**:
- Verifica que tengas conexión a internet
- Asegúrate de que las APIs de OpenDataSoft estén disponibles

**Errores de compilación**:
- Verifica que tengas Node.js 18+ instalado
- Ejecuta `npm install` para reinstalar dependencias
- Verifica que Angular CLI esté actualizado: `npm install -g @angular/cli@latest`

**Problemas de rendimiento**:
- La aplicación está optimizada con OnPush Change Detection
- Los marcadores se limitan a 15 para mantener el rendimiento

## 🚀 Despliegue

### Build para producción
```bash
npm run build
```

Los archivos generados estarán en la carpeta `dist/` y listos para desplegar en cualquier servidor web estático.

### Variables de entorno
La aplicación no requiere variables de entorno adicionales, ya que consume APIs públicas.

## 🤝 Contribución

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT.