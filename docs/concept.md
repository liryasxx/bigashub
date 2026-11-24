# BigasHub concept statement

Mark Cyrell Quinio · ITPE101/ITE101

Student concept confirmed; instructor review pending. Responsive React PWA for phones, tablets and desktops.


**Business and problem.** BigasHub is an online ordering system for a local rice retailer. Customers need to compare available rice, choose suitable quantities, understand bulk prices, and place orders without visiting the store first. The retailer needs to avoid selling more rice than is available when several customers buy different pack sizes of the same product.

**Customers.** Households and small food businesses browse rice by category, compare price per kilogram, choose packs, manage their cart, apply eligible coupons, provide delivery information, and pay through Maya's sandbox-hosted checkout. Customers can view only their own orders and cancel an unpaid order.

**Administrator.** The store operator maintains products, categories, selling formats, stock receipts and adjustments, bulk-pricing tiers, coupons, and order fulfillment. Stock adjustments require a reason and retain the actor, previous quantity, new quantity, and timestamp.

**Differentiated feature 1: shared weight inventory across selling formats.** A rice product can offer 1 kg, 5 kg, 25 kg, and 50 kg formats where configured. All formats consume the same product stock measured internally in grams. One 25 kg sack plus five 1 kg packs reserves 30,000 grams. A transaction must reject the purchase if insufficient unreserved stock remains. The first version assumes rice can be repacked; guaranteeing unopened branded sacks would require separate inventory and is outside this draft.

**Differentiated feature 2: automatic bulk pricing.** The backend groups the customer's requested weight by rice product, selects that product's eligible quantity tier, and calculates the bulk discount. Splitting the same rice into several cart lines cannot change its eligibility. Tier rules are administered separately from coupons. Prices and tier details are snapshotted into the order so later catalog changes do not rewrite a purchase.

**AI feature.** A customer can ask, for example, “Show rice options for 10 kg within my budget.” The backend retrieves active, available candidates, computes quotes using its pricing rules, and sends only necessary catalog information to a real AI provider. It validates returned IDs and renders names, prices, quantities, and availability from database records. Unsupported product claims are excluded. Provider failure falls back to ordinary search with a clear label.

**System boundary.** React PWA storefront and admin screens, Node.js/Express REST API, PostgreSQL database, Maya Checkout Sandbox, and one real AI provider. The system demonstrates test payments and manual local fulfillment. It does not process live payments or operate a multi-seller marketplace.

