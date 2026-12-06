# AMAK

AMAK is a Ghanaian mobile data reseller portal with a Next.js app, a PostgreSQL database, a merchant storefront directory, and an admin console. Run the AMAK app from the repository root. The original AMAK frontend and backend are also available in their respective directories.

## Run locally

1. Start PostgreSQL and create a dedicated local database.
2. Copy `.env.example` to `.env` and set the database URL, authentication secret and local admin credentials.
3. Install dependencies, apply the schema and optionally load demo records.

   ```sh
   npm ci
   npx prisma db push
   node --env-file=.env --import tsx prisma/seed.ts
   npm run dev -- --hostname 127.0.0.1 --port 3100
   ```

4. Open [AMAK locally](http://localhost:3100). Use the admin credentials from `.env` to sign in, or open the storefront directory at `/store`. The demo seed resets application settings and belongs in a disposable local database.

For a deployment, configure your actual site URL, storefront domain if applicable, support contacts and service credentials. The local demo disables automatic provider dispatch, wallet top-ups and Mobile Money claims.

## Elitnut provider

Set `ELITNUT_API_KEY` in the server environment or enter it in Admin → Settings → Provider APIs. Enable routing and choose Elitnut for the desired networks. The connection test reads MTN transaction history without submitting a purchase. The app checks in-flight orders every 120 seconds when the background poller is enabled.

Existing TSK Connect order references are kept for manual reconciliation. Elitnut accepts package sizes in MB and supplies no documented number verification endpoint, so AMAK continues to use its local MTN verification list.

## GrandTech AFA

Open Admin → Settings → Order Processing APIs and enter the GrandTech API key. Select **Fetch price tiers**. AMAK selects a single available tier automatically, or you can choose from the returned tiers. Select **Save GrandTech setup** to activate it. Server environment variables `GRANDAPI_API_KEY` and `GRANDAPI_AFA_PRICE_ID` provide a fallback when no setup has been saved. AMAK keeps its own customer fee.

Wallet orders are submitted after the wallet debit commits. Storefront orders are submitted after Paystack verifies payment. AMAK checks GrandTech every 120 seconds for pending statuses using authenticated lookups. The provider's callback is unsigned, so this flow uses the status endpoint. If submission has an uncertain result, it stays flagged in Admin → AFA for review to avoid duplicate registrations.
