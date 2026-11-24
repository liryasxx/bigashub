# Responsive interface specification

Confirmed by Cy: the app must be mobile responsive like Qihon. This describes responsive and installable behavior; Qihon's branding, source code and account data are not part of this project.

## Layout rules

Use a mobile-first stylesheet, fluid CSS Grid/Flexbox, a viewport meta tag, bounded images and content-driven breakpoints. Start at 320 CSS px. Use rem for text, at least 16 px body text and input text, and at least 44 × 44 px primary touch controls. Never fix the whole page to a desktop width. Do not hide overflow to conceal a broken layout.

| Width | Catalog | Navigation | Checkout | Administrator |
| --- | --- | --- | --- | --- |
| 320–479 px | One readable product column; compact image and price | Compact header, search, bottom Home/Shop/Cart/Orders/Account navigation | One-column form and summary; unobscured payment button | Records as stacked cards; filters in a labeled drawer |
| 480–767 px | Two columns if each card still fits its content | Same compact navigation | One column | Stacked cards or a readable small grid |
| 768–1023 px | Two or three columns | Expanded header; accessible filter drawer | One column, or two only when labels/errors remain readable | Collapsible sidebar, content-first dashboard |
| 1024 px and above | Three or four columns with bounded content width | Full header and visible filters | Shipping form beside order summary | Sidebar and structured tables |

Breakpoints are initial design choices. Revise them when real content requires it. Product names wrap, monetary values stay readable, and extra-long user content cannot enlarge the page.

## Screen behavior

| Screen | Required behavior on a phone |
| --- | --- |
| Home/shop | Search accessible in the header; useful category filters; clear PHP price/kg and available pack formats. Loading, empty, error and offline states have visible text. |
| Product | Image, rice description, pack selection and quantity controls stack. Selected format, total kilograms and server quote remain unambiguous. Bulk tiers are readable without hover. |
| Cart | Each item shows rice name, format, count, kilograms, line amount and remove control. Totals distinguish base subtotal, bulk discount, coupon discount, delivery and total. |
| Login/register | Persistent labels, visible password toggle with accessible name, email keyboard, password-manager autocomplete and inline errors. Keyboard must not conceal the submit button or error. |
| Checkout | Mobile-friendly phone/postal inputs, accessible address fields, visible delivery charge and final summary. Preserve form data when navigating back from Maya. Show pending/verified status accurately. |
| Orders | Stacked cards with date, amount and status; detail timeline; cancel/retry only when the API allows them. Pending verification remains distinguishable from successful payment. |
| AI finder | Suggested rice is displayed as regular product cards populated with authoritative catalog values. Disclose AI assistance and fallback. Do not overlap chat input with bottom navigation. |
| Admin catalog/inventory | The same operations available on desktop remain reachable on phones. Stock adjustment has a reason field and clear grams/kg display. Large tables become labeled records. |
| Admin orders/coupons | Status/date filters and row actions fit. Confirmation dialogs preserve context and focus. |

## PWA and interaction requirements

- Use safe-area padding for fixed navigation and avoid a fixed viewport height that clips content behind browser chrome. Prefer dynamic viewport units where appropriate with a usable fallback.
- Bottom navigation and sticky summaries must reserve layout space; neither may cover a field, error, button, or focused element.
- Dialogs fit the viewport with an internally scrollable body, visible close control, keyboard support and focus restoration. Follow reduced-motion preferences.
- Product/stock information cached offline must be labeled as previously loaded. Payments, checkout, AI calls and admin writes require a connection; never simulate a successful action while offline.
- Do not force an app update in the middle of checkout. Display the useRegisterSW update prompt and let the user reload at a suitable moment.
- Mobile layout, keyboard accessibility and PWA installation are separate checks.

## Acceptance checklist

Check the catalog, detail, cart, login, checkout, order return/status, AI fallback and all admin modules at 320, 390, 768, 1024 and 1440 CSS px. Also check landscape, enlarged text, keyboard-only navigation, focus visibility, slow connection and offline cache behavior. Confirm real-phone behavior on Cy's device when the app is running.

For each observation, record screen, viewport/device, action, expected result, actual result and date. No responsive browser or phone checks have been run at this design stage.

Reference: [MDN responsive web design](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design).
