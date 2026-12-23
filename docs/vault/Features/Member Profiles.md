# Member Profiles

Deep profiles for **loyalty members only** (signed in, profile finished, card), to get **more visits**. Built 2026-12-23. Code: `lib/member.ts`, `lib/foodFit.ts`, `app/api/member/route.ts`, `components/Member.tsx`, `components/MemberPanel.tsx`, `lib/owner/members.ts`, `/owner/members`. Why it works this way: [[Member Visits Come From the App Only]].

## Consent
- One yes, "Shall we get to know you?" (`member.consent`), asked on /loyalty and /thanks, or through the waiter's memory question. It also switches the waiter's memory on or off (`setKnow`). No, or off later, deletes visits, food needs and facts.
- Offers are a separate yes (`details.offersConsent`), switched on /memory.
- Food needs (`NEEDS`, a fixed list such as "Low sugar") are saved one by one, each with its own yes. Never an illness; never used in messages.

## Visits (`profile.member.visits`, newest 60)
- **scan**: a member's phone opens its table link (`here`, from `GuestProvider`; fresh page loads only, because a phone reopening an old tab at home is not a visit; joins the table's order only while it is still ordering, so the last guests' bill can't land on a new member; checks table code and location pass when those are on). **order** and **paid**: from `/api/orders` and `markPaid`.
- Signals at one table within 6 h are one visit. `syncVisits` later copies the table's bill, staff-added dishes and payments, so a bill settled at the counter still counts.
- Saying yes after paying still records that visit (`noteEarlierToday`, 12 h back). A member who had already said yes but paid while signed out gets the visit when the payment is claimed onto their card (`claimPayments`). A visit the member deletes stays deleted (`forgot`).
- If a friend's phone ordered, /thanks links the visit through the member's own scan or payment (`finishedVisit`).
- /thanks asks "Which were yours?" and "Who did you come with?".
- Test-mode visits are marked `test` and never count. Orders carry `live: true` only when real; only those feed taste ([[Taste and Recommendations]]).

## Habits (`insight`)
- Cafe days run to 5 am. Rhythm = middle gap of the last 8, from three visits. **Slipping** after 1.5 times the rhythm (at least 3 days late), or 30 days without a rhythm. **Lost** after 3 times (at least 60 days), or 90.
- "Usual" counts only dishes they said were theirs, or everything when they came alone.

- `/owner/members` shows **Visits not tracked** until they say yes (`statusOf` in `lib/owner/members.ts`), with "Hasn't answered" or "Said no" under the name. **No visits yet** is only for members who said yes.

## Who to bring back (`bringBack`, `/owner/members`, manager+)
- Reasons: birthday or anniversary within 7 days, reward or gift waiting, ₹1,000 or less from a gift, late for their rhythm, came once.
- Messages never say "you haven't visited" (they may have come without scanning), never mention food needs, and promise nothing new.
- Sent by hand through the manager's WhatsApp. Needs the offers yes; at most two in 30 days and none within 7 days of the last; logged. "Came back" = a visit within 30 days of the last message.

## Waiter ([[AI Waiter]])
- Opens with "Welcome back, … The usual …?" (`hello`; only if in stock, it fits diet and allergies, and they have no saved food needs), puts food needs before their usual, knows habits and food needs, and asks one small question per visit (`nextQuestion`, each at most every 120 days).
- The memory job also hears food needs; the chat asks "Shall I remember …?" before saving. The model once saved "Avoiding coffee while pregnant" as a fact, so `safeFact` also drops health words, and any fact that repeats a food need, in code.

## Not built
Automatic WhatsApp or SMS, a comparison group left without messages, staff notes, matching past PetPooja bills.
