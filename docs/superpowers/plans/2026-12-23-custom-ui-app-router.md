# Custom UI kit, App Router and responsive pages

**Goal:** Drop the third-party UI libraries for our own kit, make every page responsive, and move to the Next.js 16 App Router with client rendering.

**Approach (approved 2026-12-23):** Build `components/ui` with the same call signatures the code already uses, so call sites mostly change only their import. Convert pages area by area, making each responsive. Move to App Router, Next 16.5.3 and React 19 last, because the old libraries could block that upgrade.

Rejected: upgrading the framework first (old UI libraries in the way), and a brand-new component API (hand-rewriting 144 files for no user benefit).

## Rules for every task

- Remove: `@headlessui/react`, `@mui/material`, `@mui/icons-material`, `@emotion/*`, `sweetalert2`, `primereact`, `@tawk.to/tawk-messenger-react`. Add no replacement UI library.
- Keep: GrapesJS editor, TinyMCE, chart.js, `react-icons`, `react-aria-components`, `@dnd-kit`.
- Behaviour, copy, API calls, URLs, query strings and role redirects do not change. This is a UI and framework change only.
- Colours come from the theme tokens in `styles/globals.css` (`surface`, `panel`, `panel-raised`, `fg`, `fg-muted`, `fg-subtle`, `line`, `line-strong`, `hover`, `scrim`, `main-color`). Both themes must work. `node scripts/theme-audit.mjs <file>` must report nothing new.
- Responsive: no horizontal page scroll at 375, 768 or 1440 px. Wide tables scroll inside their own container or become cards on phones. Touch targets are at least 40 px. Dialogs fit the viewport and scroll inside.
- Accessibility: correct roles, labels, keyboard use, Escape to close, focus trapped in and returned from dialogs.
- Files stay under 500 lines. Never read `.env` files. Never commit from an agent.
- Browser checks are read-only. The backend may be production: never submit, buy, send, delete or save.

## Look (from Mobbin references)

- Tables: small muted header, 1 px `line` dividers, status pills ([FLORA](https://mobbin.com/screens/10da991b-4738-4c05-9f13-f2913a88a1b8), [Uniswap](https://mobbin.com/screens/38c077a8-9575-467a-b813-0e90ff5132c9)).
- Dialogs: left-aligned title and body, icon chip, footer buttons side by side, red for destructive ([ClickUp](https://mobbin.com/screens/a5333e2c-0527-487d-bf83-2cf2c39f85b5), [Twitch](https://mobbin.com/screens/7758c1c2-84a5-4af1-9820-728606478f8c)).
- Calendar: popover, filled ends, tinted range ([Braintrust](https://mobbin.com/screens/54ef3f32-12ed-42e5-83c2-cbd335f85bdb), [Upwork](https://mobbin.com/screens/5fd38e78-b625-43c7-9a19-ee50562ed3d9)).
- Multi-select: checkbox rows, clear action ([Superhuman Docs](https://mobbin.com/screens/39470238-303e-4b85-9bcb-5aa901425658)).

Radius `rounded-lg` for controls and `rounded-xl` for popovers and dialogs, `border-line`, focus ring in `main-color`.

## Tasks

- [x] **1. UI kit** in `components/ui/`, each with `.dom.test.ts` tests:
  - `swal.tsx` (default export with `fire`, `showLoading`, `close`), `toast.tsx`, `snackbar.tsx`, `dialog.tsx`
  - `dropdown.tsx`, `multiSelect.tsx`, `combobox.tsx`, `popover.tsx`
  - `calendar.tsx`, `inputNumber.tsx`
  - `textField.tsx`, `button.tsx`, `pagination.tsx`, `skeleton.tsx`, `tabs.tsx`, `dataTable.tsx` and the small leftovers
- [x] **2. Tawk:** no bubble on any page. "Contact developer" in the profile dropdown opens the chat, on mobile too.
- [x] **3. Swap imports** by codemod, clean up `sx` leftovers, uninstall the packages. Gate: no imports left, types and tests pass.
- [x] **4. Responsive pass** per page area, checked in Playwright at 375, 768 and 1440 px.
- [x] **5. App Router:** `pages/` to `app/`, a client auth guard replacing `getServerSideProps`, `next/router` to `next/navigation`, Next 16.5.3, React 19.
- [x] **6. Final gate:** types, tests, lint, production build, Playwright sweep of every route in both themes.

## Easy to break

- `Swal.fire` replaced while another is open (loading, then success): the first promise must settle and only one dialog shows.
- `Swal.fire` HTML content containing server text: sanitise with `dompurify`.
- Dropdown inside a scrolling dialog: the menu must not be clipped, and Escape closes only the menu.
- Calendar values are local dates: picking a day must never shift it by timezone.
- Expired or missing token: the user reaches sign-in with no flash of protected content and no redirect loop.
