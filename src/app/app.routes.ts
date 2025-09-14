import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () =>
      import("./features/home/home.page").then((m) => m.HomePageComponent),
  },
  {
    path: "map",
    loadComponent: () =>
      import("./features/postal-map/postal-map.page").then(
        (m) => m.PostalMapPage
      ),
  },
  {
    path: "**",
    redirectTo: "",
  },
];
