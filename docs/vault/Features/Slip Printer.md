# Slip Printer

Prints a "PAID ONLINE" slip at the billing counter when a guest pays in the app. Built 23 Dec 2026; **not yet tried on the cafe's printer**. PetPooja can't do this ([[Payments and Razorpay]]); our app still settles the bill there, recorded as Cash.

## Parts
- **Windows program** `printer-app/Program.cs`: tray app, C# 5 on .NET Framework 4.6.1+ (in Windows 10). `printer-app/build.ps1` compiles it with Windows' own `csc` into `public/downloads/SkyparkPrinter.exe`, which is committed (Amplify can't build it). Not signed, so Windows warns at first open.
- **Server** `lib/printer.ts`, doc `printer` (one computer, recent slips). `POST /api/printer/pair` (code → token), `POST /api/printer/sync` (Bearer token; reports results, gets slips).
- **Admin** `/owner/printer`: managers see it, test and reprint; owners connect and disconnect. Today's "Needs you" shows slips not printed, or the program off while live tables are open.

## How it works
- The program only makes outgoing calls: no fixed IP or router change. `notifyPrinter()` (`lib/live.ts`) sends "check now" on a private channel in the existing AppSync `/tables` namespace; it also checks every 30 s (10 s without live settings).
- Slips are **worked out from paid tables at each check** (`missingSlips`), not queued at payment, so none is lost if the server stops half-way. Live tables only, payments since pairing, up to 12 h old.
- `settle` slip ("SETTLE ON POS BY HAND") when `bill_settlement` failed, or gave no answer within a minute. The paid slip also warns of overpayment, or a table the till had already closed.
- States: waiting, sent, queued (Windows holds it: printer off or no paper), printed, failed (retried each minute, 10 tries).
- Printed once: the program keeps `printed.txt` (started/done per slip id + reprint number). Started but not done prints again, marked "POSSIBLE DUPLICATE".
- Pairing code: 8 digits, once, 10 minutes, 10 tries. Server stores only hashes; the token is encrypted on the PC (DPAPI). A new pairing replaces the old computer.

## On the POS computer
- Lives in `%LOCALAPPDATA%\SkyparkPrinter` (copies itself there; `log.txt`, `settings.json`), starts with Windows sign-in. Opening a newly downloaded copy replaces the running one.
- "Receipt printer commands" = ESC/POS sent raw; "Windows driver" is for printers that don't understand it.

## Changing it
- New version: change `VERSION` and `AssemblyVersion` in `Program.cs` and `PRINTER_APP` in `lib/printer.ts`, run `build.ps1`, commit the exe. Admin then offers the download; it doesn't update itself.
- Slip wording is on the server, so it needs no new program.
- Testing: `SkyparkPrinter.exe --server http://localhost:3001 --dir <folder> --to-file out.pdf` (own settings, no install; with the Windows driver and Print to PDF).
