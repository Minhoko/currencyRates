# EUR travel reference rates

Daily at 04:37 UTC, GitHub Actions checks the [exchange-api](https://github.com/fawazahmed0/exchange-api) EUR feed (CC0-1.0), falling back to its Cloudflare mirror. No API key or Fixer calls. These indicative rates are for expense estimates.

- currencyRates.json keeps the flat, 173-code legacy contract. One EUR buys the indicated number of units.
- currencyRates.v2.json adds ZWG and VED (175 codes in total, including the 173 legacy values), the provider date (asOf), fetch time (UTC), source, and preserved-code exceptions.
- CLF is unavailable. ZMK and ZWL differed by more than 2× at migration. For compatibility, the three retain their 2026-12-10 published values. Do not use them as current quotes.

Run npm test and npm run refresh with Node 22+ from an up-to-date master checkout. No dependencies to install. An invalid day, missing currency, invalid number or exceptional move stops publication if both endpoints fail validation. Review the upstream quote and units before changing any hold or threshold. Use Actions → Daily EUR rates → Run workflow on master to retry. The workflow requests a legacy Pages rebuild if the latest build does not match HEAD. Confirm both public JSON files match the same revision. Never commit .env.

After each refresh the workflow verifies both public files against the checkout. A failed run opens a GitHub issue assigned to the repository owner. Further failures update it and a successful verified run closes it. Delivery depends on GitHub notification preferences. This job cannot detect a scheduler outage that prevents the workflow from starting.
