# Plantd — MVP requirements

## Goal
A fast, map-first garden memory tool: remember what is planted, where, and when. Target 5–15 seconds to record a typical planting.

## Must have
- Responsive browser interface for desktop/laptop and iPhone.
- Zoomable, pannable freeform vector garden map, no fixed grid or permanent satellite background.
- Editable irregular borders, beds and permanent features; movable pots and raised beds.
- Place plants at arbitrary map coordinates; support individual plants and quantity-based groups. Row planting deferred; optional freeform group extents may follow.
- Clear scalable plant-type icons with optional flower color; reduce marker clutter at low zoom.
- Search a bundled plant catalogue by common and scientific name, with custom plants/varieties and optional sourced seasonal information.
- View expected flowering by month with automatic common plant estimates, clearly distinguishing unknown timing; optional manual flowering months. Adjustable real-world map scale and approximate bed areas. Optional read-only 3D seasonal preview with rotation, deep zoom/panning, selectable plant tags, optional visual enlargement and dimension overrides, with no additional hosting.
- Quick add: plant and position required; quantity defaults to one, planted date defaults to today or can be unknown; variety, color and notes optional.
- Derive exact calendar-day planting age and approximate automatic growth stage; optional method (seed/transplant/bulb/established).
- Optional dated photo journal per saved planting, private Drive storage in Apps Script and browser-local storage in the static version; automatic compressed photo uploads with legacy photo compatibility.
- Move, edit, duplicate, search and archive plantings. Retain history. Moving a container moves its contents; reshaping a bed does not relocate existing plants.
- One private garden shared between devices, secure sign-in, save confirmation, and export/import of garden records (JSON; CSV for plant list); photos backed up separately.
- No additional subscription, payment details, purchased domain, or servers to manage.

## Technical direction
Use lightweight HTML/CSS/JavaScript and SVG. Keep the UI independent of a storage adapter. GitHub stores source and synthetic demonstration data only. GitHub Pages may serve the demonstration. Preferred live deployment: private Google Apps Script web app, using Google Sheets/Drive for persistent records, subject to mobile and authorization testing. Start locally before integrating live storage.

## Out of scope for MVP
Automatic identification, offline synchronization, QR codes, watering reminders, crop rotation, supplier/price/seed source, and harvest analytics.

## Privacy
Never commit actual garden imagery, layout, planting records, addresses, account credentials, tokens, or private spreadsheet IDs to public source. Use generated sample data; enforce authentication and validate mutations on the live backend. Do not enable billing or public write access.

## Acceptance
The owner can correct the initial garden layout, place/move/group/archive a planting, find it later, and load the same records on a laptop and iPhone. A typical new planting takes no more than 15 seconds in usability testing. Backups can be exported and restored without platform-specific tools.
