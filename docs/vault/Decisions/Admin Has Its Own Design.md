# Decision: Admin has its own design
Date: 2026-12-23
Status: accepted

## Context
The admin reused the guest app's dark, narrow, orange look. It ran long on phones, controls were small, and each page had its own buttons and alerts.

## Decision
- A separate, calm look for people working: neutral surfaces, light or dark by device, orange only for "where you are" and charts, black main buttons.
- Colour always comes with a word (Pill). No emoji, no browser `alert`/`confirm`.
- Today opens with what needs a person, not with charts.
- One shared kit in `components/admin/` and one stylesheet, `app/owner/admin.css`.

## Consequences
- Admin and guest styles don't affect each other, except shared resets and print rules in `globals.css`.
- New admin pages use the kit. See [[Owner Dashboard]].
