# Plantd contributor instructions

Read REQUIREMENTS.md and ROADMAP.md before changing scope. Plantd is a fast, free, map-first personal garden memory tool, not a general garden management system.

- Keep the interface responsive for laptop and iPhone; favor simple, large, touch-friendly controls.
- Use lightweight HTML/CSS/JavaScript and SVG, with no external runtime dependencies unless justified.
- Treat the repository as public: never add real property layouts, satellite images, planting records, locations, private spreadsheet identifiers, credentials or tokens.
- Work with a fictional demo. Keep private records in their authorized storage system, not source.
- Keep the UI independent from persistence. Do not enable paid services or public write endpoints.
- Preserve backwards-compatible backup formats or include explicit migrations.
- Test desktop and mobile viewport behavior, layout editing, save failures and restoration. Document which checks actually ran.
- Keep milestones small and update ROADMAP.md when scope or status changes.
