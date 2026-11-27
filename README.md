# KisanSaathi

A mobile-first AI platform for Indian farmers (Madhya Pradesh first), built with **Next.js 14**, **Tailwind CSS**, **Prisma + SQLite**, **Leaflet**, **Google Gemini API**, and the **AgroLLaMA MCP Server**.

## Architecture

```mermaid
flowchart LR
    User["Farmer / Buyer (Mobile Browser)"] --> NextUI["Next.js 14 App Router UI\n(/, /crops, /chat, /scan, /market, /about)"]
    NextUI --> API["Next.js Route Handlers\n(Zod Input Validation)"]

    API --> Prisma["Prisma ORM + SQLite\n(Product, Enquiry, ChatMessage)"]
    API --> Uploads["/public/uploads\n(Produce Photos)"]
    API --> Gemini["Google Gemini API\n(Chat Tool Loop, Vision, Explanations)"]
    API --> MCP["AgroLLaMA MCP Client\n(Streamable HTTP + 30-min Coord Cache)"]

    MCP --> AgroServer["External AgroLLaMA MCP Server\n(http://127.0.0.1:8001/mcp)"]
    AgroServer --> Tools["weather_tool, climate_tool, season_tool,\nrisk_tool, get_soil_by_coordinates, crop_score"]
```

## Features

- **Home (`/`)**: Interactive Leaflet farm pin map + GPS `"Use My Location"`, `localStorage` Farmer/Buyer role switcher, District & Season card (`season_tool`), Weather Summary (`weather_tool`), and colour-coded Drought/Heatwave/Flood risk cards (`risk_tool`).
- **Crops (`/crops`)**: Calls `crop_score`, `season_tool`, and `get_soil_by_coordinates` for the saved farm pin; shows ranked crop suitability bars + 5 sub-scores (`rainfall`, `temperature`, `soil`, `season`, `risk match`), `"Plantable Now"` badges, graceful outside-MP soil handling, and a Gemini explanation toggle in **English** or **हिंदी**.
- **AI Chat (`/chat`)**: Streaming SSE chat at `/api/chat` with a max-8-round Gemini tool-use loop exposing dynamically discovered AgroLLaMA MCP tools + local `get_mandi_prices(crop)`, saved farm coordinates in context, collapsible `"Tools used"` panels, Web Speech API voice input (`hi-IN` and `en-IN`), and SQLite chat persistence.
- **Leaf Scan (`/scan`)**: Camera capture or photo upload sent to Gemini Vision returning strict JSON (`crop`, `disease`, `confidence`, `symptoms`, `organicTreatment`, `chemicalTreatment`, `prevention`), handling unclear/non-plant photos and showing an agriculture officer disclaimer.
- **Marketplace (`/market`)**: Browse 8 seeded Madhya Pradesh produce listings with crop filters and search, post new listings with image upload (`/public/uploads`) + mock mandi price hints, and send buyer enquiries saved in SQLite.
- **About (`/about`)**: Overview of completed demo modules and planned next-phase roadmap.

---

## Setup for Both Servers

### 1. Start the External AgroLLaMA MCP Server

Start the separate **AgroLLaMA** server so its MCP Streamable HTTP endpoint listens on port `8001` (matching `AGRO_MCP_URL` default `http://127.0.0.1:8001/mcp`).

> **Note:** If AgroLLaMA is not running yet, KisanSaathi displays a friendly `"Live AgroLLaMA data unavailable"` banner on `/` and `/crops`, while Chat (`get_mandi_prices`), Leaf Scan, and Marketplace continue working normally.

### 2. Start the KisanSaathi Web App

1. **Copy environment variables:**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set your keys:

   ```env
   DATABASE_URL="file:./dev.db"
   GEMINI_API_KEY="your-gemini-api-key"
   AGRO_MCP_URL="http://127.0.0.1:8001/mcp"
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Initialize and seed the SQLite database:**

   ```bash
   npx prisma db push
   npx prisma db seed
   ```

4. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser (or mobile viewport).

---

## Verification Scripts

```bash
npx tsc --noEmit
npm run lint
npm run build
```
