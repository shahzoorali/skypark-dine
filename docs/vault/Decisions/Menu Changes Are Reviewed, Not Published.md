# Menu changes are reviewed, not published

> **Superseded 21 Dec 2026:** the owner asked for no automatic fetching. Guests now see the copy saved by the last **Fetch from PetPooja now**; see [[Menu and PetPooja]].

**Date:** 2026-12-19 · **Status:** accepted

**Context:** The admin plan proposed "sync from PetPooja → show diff → publish", with guests served a published snapshot. But the app already fetches PetPooja's menu every minute, and sold-out items depend on that freshness.

**Decision:** PetPooja stays the live source. `/owner/menu` shows changes since the last "Mark all as reviewed" instead of gating them. The saved copy (`menu-lastgood`) is used only as a backup when PetPooja fails.

**Why:** A publish gate would delay price and stock changes the owner makes in PetPooja, and make "sold out" lag. Reviewing after the fact keeps one source of truth and still catches surprises (price, veg/non-veg, renames).

**Consequences:** A wrong change in PetPooja reaches guests within a minute; the fix is in PetPooja. See [[Menu and PetPooja]], [[Admin Dashboard Plan]].
