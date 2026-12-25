# RustDesk + SecureVault (honest integration)

## Goal
Use a **saved RustDesk ID + Password** from a TMS site to connect remotely.

## What is implemented (safe handoff)
SecureVault `Connect RustDesk…` (`src/features/RustDeskConnect.tsx`, shown on
`tms-site` detail when `rustDeskId`/`rustDeskPassword` set):

- requires **explicit click** + confirmation; nothing automatic.
- **RustDesk ID** reveal + copy (non-secret).
- **RustDesk Password** **hidden**, **explicit reveal** + copy; **not logged**;
  **not** placed on a command line / env / URI.
- secrets remain **AES-256-GCM encrypted**; **not search-indexed**; readable
  only while unlocked.
- security state shown as **icon + text**, not animation.

## What SecureVault CANNOT do (honest)
SecureVault is a **browser app**. It **cannot** spawn `rustdesk.exe`, **cannot**
initiate or accept a RustDesk connection, **cannot** verify remote
reachability, and **cannot** auto-fill a remote login. It only **retrieves +
hands off** securely.

## `desktop-control` agent path (separate, explicit approval)
OpenCode `desktop-control` controls **only this local Windows desktop**:

1. **Operator** opens **RustDesk** (`C:\Program Files\RustDesk\rustdesk.exe`,
   **v1.5.3 Flutter**, verified installed).
2. **Operator** connects the remote machine; **remote-client window already
   open + connected**. `desktop-control` **cannot dial/accept** AnyDesk /
   RustDesk / UltraViewer / VNC itself.
3. Separate explicit approval to **observe** (read-only screen capture) and
   any **state-changing** action; **no** credential typing; **no** secret
   screenshots/logs; redact evidence; **no** remote-destructive action.
4. **No auto-connect, no auto-fill, no secret on CLI/env.**

## Verified on this host
- `rustdesk.exe` present `C:\Program Files\RustDesk`, `--version` = **1.5.3**.
- `--help` **launches GUI** (Flutter `initialLink:--help`, `handled by uni
  links:false`); **no CLI help**. `--connect`/`--password` **not verified** on
  this build; **not used**. `--password`-on-CLI is **rejected** (process-list
  leak).
- SecureVault can't read the browser-decrypted store from the OS shell; secrets
  must be explicitly revealed/copied by the user.

## To actually connect
Use SecureVault to **copy ID** + (explicitly) **copy password**, then **connect
in RustDesk yourself**, **or** ask to use `desktop-control` on an
**already-connected** RustDesk window with **explicit per-action approval**.
**No 120 FPS / remote-success claim** is made.
