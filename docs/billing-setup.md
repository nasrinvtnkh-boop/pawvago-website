# PawVago subscriptions: setup and release gates

Billing is **off** until `PV_BILLING_MODE` is set. Card data never touches PawVago: Checkout and the
Customer Portal are hosted by Stripe; `public.stripe_billing` stores only Stripe ids, status and period end.

## 1. Stripe (test mode first)
1. Create the product "PawVago membership" with a recurring price of **EUR 5.00 / month** (tax-inclusive).
2. Settings → Public details: add the terms URL `https://www.pawvago.com/legal.html#terms`
   (Checkout requires it because `consent_collection[terms_of_service]=required`).
3. Customer Portal: allow cancellation at period end, card updates and invoice history.
4. Webhook endpoint `https://<preview-or-live-host>/api/billing` with events:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `customer.subscription.created|updated|deleted|paused|resumed`, `invoice.paid`, `invoice.payment_failed`.
5. Optional: enable Stripe Tax and set `PV_STRIPE_AUTOMATIC_TAX=true`.

## 2. Vercel environment variables (Preview first, mark secrets as Sensitive)
| Name | Value |
|---|---|
| `PV_BILLING_MODE` | `test` (later `live`) |
| `PV_BILLING_ORIGIN` | exact HTTPS origin, e.g. `https://www.pawvago.com` |
| `STRIPE_SECRET_KEY` | `sk_test_…` (restricted key recommended) |
| `STRIPE_PRICE_ID` | `price_…` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | project URL and publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only, never in client code |
| `PV_BILLING_RELEASE_APPROVED` | `true` only when every gate below is done |

## 3. Test in Stripe test mode
Sign-in required, unconfirmed email refused, test card `4242 4242 4242 4242`, 3-D Secure card
`4000 0027 6000 3184`, declined card `4000 0000 0000 0002`, renewal, cancellation at period end,
failed payment, portal card update, duplicate clicks, bad webhook signature, wrong mode.

## 4. Release gates before live
- Company details, mediator, VAT and refund rules completed in `legal.html` and reviewed by a lawyer.
- Decide which features are paid (today: AI assistant). Founder campaign access is honoured.
- Supabase: leaked-password protection on; `reviews` policy restricted.
- Live keys, live price and live webhook configured; `PV_BILLING_RELEASE_APPROVED=true`.
