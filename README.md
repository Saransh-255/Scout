# Scout — AI Travel Companion & Dynamic Itinerary Engine

**Scout** is a cross-platform mobile application built with **Expo (React Native)** and **TypeScript**, powered by **Google Gemini AI** and paired with an optional **Node.js / Mongoose** serverless backend. It generates realistic day-by-day travel itineraries constrained by your actual flight arrival and departure times, tracks your live progress against the clock, displays official US Department of State travel advisories, recalculates plans in real time from your live GPS coordinates when plans change, analyzes photos with trip-aware multimodal vision (**Scout Lens**), and powers a context-aware **Scout Chat** assistant.

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture Overview](#architecture-overview)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Frontend Setup](#frontend-setup)
  - [Backend Setup (Optional / Serverless API)](#backend-setup-optional--serverless-api)
- [Compiling & Building](#compiling--building)
- [Testing](#testing)
- [Backend API Reference](#backend-api-reference)
- [License](#license)

---

## Key Features

1. **Dynamic AI Itinerary Generation (`src/services/gemini.ts`)**
   - Builds multi-day itineraries tailored to destination, travel dates, pacing (`relaxed`, `moderate`, or `intense`), and traveler interests, complete with GeoJSON `[longitude, latitude]` coordinates.
   - Executes directly via the built-in Gemini client (`generateItineraryWithGemini`) with automatic fallback across candidate models (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-3.8-flash`, `gemini-flash-latest`), eliminating remote server polling delays.
   - Prevents duplicate venues or titles across days while keeping lodging consistent.

2. **Flight Arrival & Departure Constraints (`src/components/itinerary/FlightTimesCard.tsx`)**
   - Accepts Day 1 arrival time and final-day departure hour (with quick presets or custom `HH:MM` input).
   - Filters and schedules activities so nothing starts before you arrive on Day 1 or extends past checkout/transit on your final day.

3. **Neutral Lodging Normalization (`normalizeHotelItem`)**
   - Instructs Gemini never to guess or invent specific hotel brand names.
   - Post-processes lodging items in both frontend and backend so accommodations appear cleanly as `"Hotel"`, `"Hotel Check-in"`, or `"Hotel Check-out"` with `address: "Hotel"`.

4. **Live Date Tracking & Schedule Awareness (`src/utils/date.ts`)**
   - Automatically determines whether your trip is **Upcoming** (with countdown), **Active** (highlighting today's day number), or **Completed**.
   - Classifies each item on today's schedule as `Happening Now`, `Upcoming`, or `Past`.
   - Dynamically adapts the skip button label to `"could not attend?"` for past activities and `"Cannot attend?"` for live or upcoming activities.

5. **Real-Time GPS Itinerary Healing (`healItineraryWithGemini` / `backend/api/itinerary/heal.js`)**
   - When you mark an activity as missed or skipped, Scout reads your live device GPS coordinates (`expo-location`) and current time.
   - Marks the skipped item as `cannot_attend`, inserts a nearby `Local Artisan Rest Stop` at your coordinates, and updates remaining activities on that day as `healed` without disturbing future days.

6. **Official US State Department Travel Advisories (`src/services/advisoryApi.ts`, `src/components/itinerary/TravelAdvisoryCard.tsx`)**
   - Resolves city names, aliases, and countries to their sovereign nation and constructs the dynamic State Department URL:
     `https://travel.state.gov/en/international-travel/travel-advisories/<country>.html`.
   - Uses Gemini to extract and display color-coded advisory levels (Levels 1–4), summaries, alert areas, key precautions, and direct links to the official advisory page.

7. **TripAdvisor TypeAhead Geo Resolution (`src/services/tripadvisorApi.ts`)**
   - Queries TripAdvisor's TypeAhead endpoint during onboarding to attach unique `document_id` references (e.g., `geo:298184`) with curated fallback suggestions if offline.

8. **Scout Lens — Trip-Aware Multimodal Vision (`src/components/lens/ScoutLensModal.tsx`)**
   - Capture photos with the camera or pick from your library (`expo-image-picker`), with quick presets for identifying landmarks, analyzing menus/food, translating signs, and local etiquette tips.
   - Injects your active trip context (destination, dates, current day number, today's planned activities, pacing, flight times) into the Gemini Vision prompt and lets you send the analysis straight into **Scout Chat**.

9. **Context-Aware Scout Chat (`sendChatMessage` / `buildChatItinerarySystemInstruction`)**
   - Grounds every chat message in two structured sections:
     - **Where the user is travelling**: destination, dates, nights, arrival/departure windows, pacing, interests, and active travel advisory.
     - **Where the user stands in the planned itinerary**: real-world clock, trip phase (active/upcoming/completed), active day, activities happening now, next up today, completed earlier, skipped/healed records, and the full multi-day overview.

10. **Device-Local Secure Credential & Trip Persistence (`src/utils/storage.ts`)**
    - Stores your Gemini API key strictly in local device storage (`expo-secure-store` Keychain/Keystore on iOS/Android; `localStorage` on Web) rather than `.env` variables, and persists active trip state via `AsyncStorage`.

---

## Architecture Overview

```
┌───────────────────────────────────────────────────────────────────┐
│                      Scout Mobile & Web App                       │
│            Expo SDK 58 • React Native • Expo Router               │
│                                                                   │
│  Routes (src/app/): setup.tsx ─▶ onboarding.tsx ─▶ index.tsx      │
│  Contexts: AuthContext (API key) • TravelContext (trip & items)   │
└───────────────┬───────────────────────────────────┬───────────────┘
                │                                   │
                ▼                                   ▼
┌───────────────────────────────┐   ┌───────────────────────────────┐
│   Built-In Client Services    │   │   Optional Node/Vercel API    │
│        (src/services/)        │   │          (backend/)           │
│ • gemini.ts (Chat, Vision,    │   │ • Serverless handlers (/api/*)│
│   Itinerary Gen & Healing)    │   │ • Mongoose GeoJSON models     │
│ • advisoryApi.ts (State.gov)  │   │   (Trip, ItineraryItem, User, │
│ • tripadvisorApi.ts (TypeAhead│   │    Expense, ScamHotspot)      │
│   & Attractions)              │   │ • Daily cron advisory sync    │
└───────────────┬───────────────┘   └───────────────┬───────────────┘
                │                                   │
                └──────────────┬────────────────────┘
                               ▼
                 ┌───────────────────────────┐
                 │     Google Gemini API     │
                 │  (Text, JSON & Vision)    │
                 └───────────────────────────┘
```

---

## Project Structure

```text
scout/
├── app.json                          # Expo app metadata, icons, plugins & native permissions config
├── eas.json                          # EAS Build profiles (development, preview APK, production)
├── metro.config.js                   # Metro bundler configuration (with punycode polyfill)
├── package.json                      # Frontend dependencies and npm test/start scripts
├── tsconfig.json                     # Strict TypeScript config with @/* path aliases
├── scripts/
│   └── test-frontend-services.ts     # Automated frontend unit & service test suite
├── src/
│   ├── app/                          # Expo Router file-based screens
│   │   ├── _layout.tsx               # Root AuthProvider/TravelProvider & RouteGuard
│   │   ├── setup.tsx                 # Step 1: Secure local Gemini API key setup
│   │   ├── onboarding.tsx            # Step 2: Destination search, dates & arrival/departure times
│   │   └── index.tsx                 # Main screen: Itinerary Engine + Scout Chat + Scout Lens
│   ├── components/
│   │   ├── chat/                     # ChatHeader, ChatInput, MessageBubble, markdownStyles
│   │   ├── common/                   # Shared BrandHeader UI
│   │   ├── itinerary/                # ItineraryView, ItineraryTimeline, ItineraryItemCard,
│   │   │                             # TripGeneratorForm, TravelAdvisoryCard, FlightTimesCard
│   │   ├── lens/                     # ScoutLensModal (camera/gallery AI vision)
│   │   └── onboarding/               # DatePickerCard
│   ├── context/
│   │   ├── AuthContext.tsx           # Gemini API key auth state backed by secure local storage
│   │   └── TravelContext.tsx         # Active travel details & persisted itinerary state
│   ├── services/
│   │   ├── gemini.ts                 # Gemini Chat, Vision, Itinerary Gen, Healing & Hotel normalizer
│   │   ├── itineraryApi.ts           # Direct built-in itinerary generation & healing wrappers
│   │   ├── advisoryApi.ts            # Country resolution, travel.state.gov URLs & advisory parser
│   │   ├── tripadvisorApi.ts         # TripAdvisor TypeAhead destination lookup
│   │   ├── tripadvisorAttractions.ts # TripAdvisor attraction listing extraction
│   │   └── apiConfig.ts              # Backend URL resolution helper
│   ├── types/                        # TypeScript domain definitions (auth, chat, itinerary, travel)
│   └── utils/
│       ├── date.ts                   # Date tracking, active day computation & schedule timing
│       ├── location.ts               # Live GPS coordinate fetcher via expo-location
│       └── storage.ts                # Cross-platform SecureStore / AsyncStorage / localStorage wrapper
└── backend/                          # Optional Express & Vercel Serverless Backend
    ├── package.json                  # Backend dependencies (Express, Mongoose, @google/generative-ai)
    ├── vercel.json                   # Vercel routes, CORS headers & daily 03:00 UTC advisory cron
    ├── .env.example                  # Sample backend environment variables
    ├── api/
    │   ├── health.js                 # GET /api/health
    │   ├── cron/aggregate-advisories.js # Cron endpoint for advisory & scam ingestion
    │   ├── destinations/             # advisory.js, attractions.js, typeahead.js
    │   ├── itinerary/                # generate.js, heal.js
    │   └── vision/                   # analyze.js
    ├── scripts/
    │   └── run-tests.js              # Backend GeoJSON, Mongoose, handler & advisory test suite
    └── src/
        ├── server.js                 # Local Express adapter mounting Vercel serverless handlers
        ├── lib/                      # db.js, http.js, gemini.js, countryAdvisories.js,
        │                             # advisoryFetcher.js, advisorySources.js, scamIngestion.js,
        │                             # tripadvisorAttractions.js
        └── models/                   # User, Trip, ItineraryItem, Expense, ScamHotspot + GeoJSON schemas
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 18.0.0` and **npm**
- A **Google Gemini API Key** (entered directly inside the app during setup)
- *(Optional)* **Expo Go** mobile app or Android Studio / Xcode for device/emulator testing
- *(Optional)* **MongoDB** (Atlas or local) if running the optional backend server

### Frontend Setup

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```

2. Start the Expo development server:
   ```bash
   npx expo start
   ```
   From the interactive Expo CLI, press:
   - `a` to open on an Android emulator/device
   - `i` to open on an iOS simulator
   - `w` to open in the web browser

3. Inside the app:
   - **Step 1 (`/setup`)**: Paste your Gemini API key. It is stored securely on your device (`SecureStore` on iOS/Android, `localStorage` on web).
   - **Step 2 (`/onboarding`)**: Search for your destination, pick start/return dates, and set your arrival and departure times.
   - **Main Screen (`/`)**: Generate your personalized itinerary, view travel advisories, heal missed activities, chat with **Scout**, or open **Scout Lens** via the camera button.

### Backend Setup (Optional / Serverless API)

The mobile app runs itinerary generation, healing, advisories, vision, and chat directly using built-in Gemini client services without requiring a backend server. However, if you want to run or deploy the Node.js/Mongoose/Vercel serverless backend:

1. Navigate to `backend/` and install dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Create `backend/.env` from the template (`backend/.env.example`):
   ```bash
   cp .env.example .env
   ```
   Configure `MONGODB_URI`, `GEMINI_API_KEY`, `PORT` (default `3001`), and optional `CRON_SECRET`.

3. Start the local Express server:
   ```bash
   npm run dev
   ```

---

## Compiling & Building

- **TypeScript Typecheck**:
  ```bash
  npx tsc --noEmit
  ```

- **Linting**:
  ```bash
  npx expo lint
  ```

- **Export Production Metro Bundles (`dist/`)**:
  ```bash
  npx expo export --platform android
  npx expo export --platform ios
  npx expo export --platform web
  ```

- **Cloud Native Builds via EAS (`eas.json`)**:
  ```bash
  # Standalone Android APK
  npx eas-cli build --platform android --profile preview

  # Production Android App Bundle / iOS build
  npx eas-cli build --platform android --profile production
  npx eas-cli build --platform ios --profile preview
  ```

- **Local Native Compilation**:
  ```bash
  npx expo prebuild
  npx expo run:android   # or npx expo run:ios
  ```

---

## Testing

Scout includes automated verification suites for both frontend services and backend handlers/models:

- **Run Frontend Service Tests** (43 tests covering date utilities, itinerary generation/healing, hotel normalization, State Department advisory resolution, local storage persistence, schedule timing, Scout Lens prompts, and Scout Chat context):
  ```bash
  npm test
  ```

- **Run Backend Tests** (61 tests covering GeoJSON Point/Polygon validation, Mongoose `2dsphere` models, Gemini JSON parsing, hotel normalization, serverless handlers, advisory aggregation, scam ingestion, and TripAdvisor extraction):
  ```bash
  npm run test:backend
  ```

- **Run Full Test Suite (104 tests total)**:
  ```bash
  npm run test:all
  ```

---

## Backend API Reference

When running `backend/src/server.js` or deploying `backend/` to Vercel:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check and status info |
| `POST` | `/api/itinerary/generate` | Generates and persists a multi-day itinerary to MongoDB |
| `POST` | `/api/itinerary/heal` | Marks an item `cannot_attend` and recalculates remaining items from GPS |
| `GET` | `/api/destinations/typeahead` | TripAdvisor destination autocomplete suggestions |
| `GET` | `/api/destinations/attractions` | Fetches and extracts TripAdvisor attractions for a `documentId` |
| `GET` | `/api/destinations/advisory` | Fetches & parses official `travel.state.gov` country advisories |
| `POST` | `/api/vision/analyze` | Multimodal image analysis with active trip context |
| `GET/POST` | `/api/cron/aggregate-advisories` | Scheduled advisory ingestion and scam hotspot extraction (`0 3 * * *` UTC) |

---

## License

This project is licensed under the GNU General Public License v3.0 — see the [LICENSE](LICENSE) file for details.
