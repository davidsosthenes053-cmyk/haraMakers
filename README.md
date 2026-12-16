# Hara Makers Admin Platform

Admin web app built as a personal project for Hara Makers, an organisation that collects plastic waste and turns it into new products.

## Overview

Hara Makers collects plastic from several sources, sorts it by type and turns it into products in production batches. The app gives staff one place to log incoming plastic, track stock and production, and record income and costs, so the weight and stock figures stay accurate.

## Features

- Dashboard with collected plastic, stock and production figures, exportable as a PDF report
- Delivery logging by source and waste type, with full history
- Duplicate delivery detection so weight totals are not counted twice
- Delivery code picker for faster data entry
- Production batches tracked from raw material to finished product, with stock updated at each step
- Income and cost records
- In-app AI assistant (Gemini, via a Supabase Edge Function) with a daily message limit per user
- Dark mode saved per user
- Global error boundary so a failing page does not take down the whole app

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS |
| Backend | Supabase (PostgreSQL, Auth, Edge Functions) |
| AI | Google Gemini |
| Reports | jsPDF, jsPDF-AutoTable |
| Hosting | Vercel |

## Getting started

### Prerequisites

- Node.js 20 or later
- A Supabase project

### Installation

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/davidsosthenes053-cmyk/haraMakers.git
   cd haraMakers
   npm install
   ```

2. Copy `.env.example` to `.env` and add your Supabase project URL and anon key.

3. Start the development server:

   ```bash
   npm run dev
   ```

### Environment variables

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon (public) key |

The AI assistant also needs `GEMINI_API_KEY` set as a secret on the Supabase Edge Function.

## Future improvements

- Role-based access for field staff, production staff and managers
- Charts of collected plastic and output over time, by source and waste type
- Mobile-friendly delivery logging for collection points
- Impact reporting (kilograms of plastic diverted) for funders and partners
- Automated tests for stock and weight calculations

## Author

David Sosthenes Nyakia ([GitHub](https://github.com/davidsosthenes053-cmyk))
