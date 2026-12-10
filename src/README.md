# Frontend Layout Guide

This project is a React + TypeScript app built with Vite. This file describes
the standard way to organize pages, features, and shared app-level code so that
every new file has an obvious home.

## Page organization rule

**Every page lives in its own folder, named after the page.** The folder holds
the page component plus any components that are only used by that page.

```
src/pages/
├── Home/
│   ├── HomePage.tsx        ← the page component (named export)
│   └── components/         ← components used only by this page
│       ├── HeroSection.tsx
│       └── ServicesSection.tsx
├── Cars/
│   ├── CarsPage.tsx
│   └── VehicleDetailsPage.tsx
└── Login/
    └── LoginPage.tsx
```

Rules of thumb:

1. **One folder per page**, named after the page (`Home/`, `Cars/`, `Login/`…).
   Do not create single-file pages at `src/pages/SomePage.tsx`.
2. **The page component has a named export** matching the folder
   (`export function HomePage()`), and is imported in `src/app/routes.tsx`
   or `src/app/App.tsx`.
3. **Page-private components go in a `components/` subfolder** next to the page
   (`src/pages/Home/components/HeroSection.tsx`). Shared, reusable UI belongs
   in `src/features/` instead.

Example — adding a new "Contact Us" page:

```
src/pages/ContactUs/
├── ContactUsPage.tsx     ← export function ContactUsPage() { ... }
└── components/
    └── ContactUsForm.tsx
```

Then register it in `src/app/routes.tsx`:

```tsx
import { ContactUsPage } from "@/pages/ContactUs/ContactUsPage";
// ...
{ path: "contact-us", element: <ContactUsPage /> },
```

## Where everything else lives

| Path                     | Purpose                                                                                                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`               | App shell: router (`routes.tsx`, `App.tsx`), layouts, route guards, shared UI (`components/ui/`)                                                                                    |
| `src/features/`          | Domain features (e.g. `cars`, `auth`, `admin-chat`, `test-drive`). Each feature holds its own `components/`, `hooks/`, `services/`, `utils/`, `data/`, and `types/`                 |
| `src/components/`        | Small cross-feature shared components (e.g. `common/LoadingSpinner`)                                                                                                                |
| `src/styles/`            | Global CSS. Entry point is `index.css` (imported by `src/main.tsx`); `index.css` imports `fonts.css`, `tailwind.css`, and `theme.css` only — do not add parallel global stylesheets |
| `src/lib/`, `src/utils/` | Generic helpers with no domain coupling                                                                                                                                             |
| `src/tests/`             | Manual / contract test scripts                                                                                                                                                      |

**Quick test:** if you can't tell from the path what a file belongs to, it's
probably in the wrong place.
