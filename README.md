# Hara Makers Admin Platform

An admin platform for Hara Makers, a Malaysian social enterprise that collects plastic waste and turns it into new products.

## The problem

Hara Makers collects plastic from different sources, sorts it by type, and turns it into products in production batches. The team needed one place to log what comes in, how much of it there is, what gets produced from it, and what it costs and earns, with totals they could trust.

## What it does

- **Dashboard:** an overview of collected plastic, stock and production at a glance, exportable as a PDF report.
- **Materials:** log incoming deliveries by source and waste type, with a full history. Duplicate deliveries are detected so weight totals stay accurate, and a delivery-code picker speeds up data entry.
- **Production:** create and track production batches from raw material to finished product, with stock updated as batches move forward.
- **Finance:** record income and costs.
- **AI helper:** an in-app assistant for staff questions, powered by Gemini through a Supabase Edge Function, with a daily message limit per user.
- **Settings:** per-user preferences, including dark mode saved to each account.
- **Reliability:** a global error boundary so one failing screen doesn't crash the app, and a fix for stale login sessions.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS |
| Backend | Supabase (PostgreSQL, Auth, Edge Functions) |
| AI | Google Gemini (via Supabase Edge Function) |
| Reports | jsPDF, jsPDF-AutoTable |
| Hosting | Vercel |

## Run it locally

```bash
npm install
# create a .env file with your own Supabase project values:
# VITE_SUPABASE_URL=...
# VITE_SUPABASE_ANON_KEY=...
npm run dev
```

## Room for further development

- Role-based access, so field staff, production staff and managers see only their own screens
- Charts showing collected plastic and output over time, by source and waste type
- A mobile-friendly delivery logging screen for use at collection points
- Exporting impact figures (kilograms of plastic diverted) for funders and partners
- Automated tests for the stock and weight calculations

## Author

Built by David Sosthenes Nyakia: design, development and deployment.
