# Vastushilpa Sangath LLP — LAN Setup Guide

This portal runs as a single Next.js process on an office server PC and is accessed by workstations over the LAN via a fixed internal IP or `portal.sangath.local`.

## 1. Install and Build
```powershell
pnpm install
Copy-Item .env.example .env.local
# Edit .env.local to set SESSION_SECRET and SEED_ADMIN_PASSWORD
pnpm build
pnpm start
```
The server binds to `0.0.0.0:3000` by default.

## 2. Open Windows Firewall (Port 3000)
Run PowerShell as Administrator on the office server PC:
```powershell
New-NetFirewallRule -DisplayName "Sangath Studio Portal" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
```

## 3. Configure `portal.sangath.local`
- **Preferred (Router / Office DNS):** Add a local DNS A record pointing `portal.sangath.local` to the server PC's static LAN IP (e.g., `192.168.1.50`).
- **Fallback (Per-PC hosts file):** Add `<SERVER_IP> portal.sangath.local` to `C:\Windows\System32\drivers\etc\hosts`.

Workstations can then open `http://portal.sangath.local:3000`.

## 4. Google Workspace OAuth (Optional)
1. Create an OAuth 2.0 Client ID in Google Cloud Console (Internal / `@vssangath.org`).
2. Add `http://portal.sangath.local:3000/api/auth/google/callback` as an authorized redirect URI.
3. Fill `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local` and restart.
4. Until then (or when internet drops), local email + password sign-in works 100% offline.

## 5. Backups
Back up the entire `./data/` directory (`portal.db` + `files/`) daily. Use SQLite backup or stop the service briefly before copying `portal.db-wal`.
