# Sangath Studio Portal — Server Hosting & Maintenance (No Docker)

Plain **Node.js 22 + `pnpm` + `systemd`**. No Docker, no hidden VM disks, ~400–600 MB app footprint plus your `data/` folder.

---

## 1. First-Time Setup (Linux Server)

### Install prerequisites
- Node.js 22 LTS
- Build tools for `better-sqlite3` (Debian/Ubuntu: `sudo apt-get install -y python3 make g++`)

### Create a dedicated non-login user
```bash
sudo useradd -r -m -s /usr/sbin/nologin sangath
```

### Clone, configure, and build
```bash
sudo git clone https://github.com/Jalpan04/vastushilp-portal.git /opt/vastushilp-portal
sudo chown -R sangath:sangath /opt/vastushilp-portal
cd /opt/vastushilp-portal
sudo -u sangath bash scripts/setup-server.sh
sudo corepack enable
sudo -u sangath pnpm install --frozen-lockfile
sudo -u sangath pnpm build
```

If migrating from an existing PC, stop the old portal first, then copy:
- `data/portal.db` and `data/files/` into `/opt/vastushilp-portal/data/`
- `Graphics & Communication/` (optional; downloadable studio templates)

Lock down sensitive files (required because SQLite is a single file):
```bash
sudo chown -R sangath:sangath /opt/vastushilp-portal/data /opt/vastushilp-portal/.env
sudo chmod 700 /opt/vastushilp-portal/data /opt/vastushilp-portal/data/files
sudo chmod 600 /opt/vastushilp-portal/.env /opt/vastushilp-portal/data/portal.db*
```

### Run automatically on boot (Hardened `systemd` unit)
Create `/etc/systemd/system/sangath-portal.service`:
```ini
[Unit]
Description=Sangath Studio Portal
After=network.target

[Service]
Type=simple
User=sangath
Group=sangath
WorkingDirectory=/opt/vastushilp-portal
Environment=NODE_ENV=production
# Change HOST to 127.0.0.1 if using Caddy/Nginx reverse proxy on the same server
EnvironmentFile=/opt/vastushilp-portal/.env
ExecStart=/usr/bin/env pnpm start
Restart=always
RestartSec=5

# OS isolation / hardening
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/opt/vastushilp-portal/data /opt/vastushilp-portal/.next

[Install]
WantedBy=multi-user.target
```
Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sangath-portal
curl http://127.0.0.1:3000/api/health
```

---

## 2. Optional: HTTPS Reverse Proxy (Recommended on Shared Wi-Fi)

If the portal runs on plain `http://192.168.x.x:3000`, logins and session cookies travel unencrypted on the LAN. To encrypt traffic and protect Node from direct exposure:

1. Set `HOST=127.0.0.1` in `/opt/vastushilp-portal/.env` and restart `sangath-portal`.
2. Put **Caddy** in front (it automatically forwards `X-Forwarded-Proto` and `X-Forwarded-Host`, which enables `Secure` cookies and CSRF origin checks):
   ```caddy
   portal.sangath.local {
     tls internal
     request_body {
       max_size 110MB
     }
     header Strict-Transport-Security "max-age=31536000"
     reverse_proxy 127.0.0.1:3000
   }
   ```

---

## 3. How to Make Changes & Update the Portal

1. **On your PC:** make changes, run `pnpm run typecheck`, then `git add`, `git commit`, and `git push`.
2. **On the server:** run one command:
   ```bash
   cd /opt/vastushilp-portal && sudo -u sangath bash scripts/update-server.sh
   ```
   (If `sangath` does not have `sudo` for `systemctl restart`, run `sudo systemctl restart sangath-portal` right after.)

   It automatically:
   1. Backs up `data/portal.db` (with `PRAGMA integrity_check;`) and `data/files/`
   2. Pulls latest code (`git pull --ff-only`)
   3. Runs `pnpm install --frozen-lockfile && pnpm build`
   4. Restarts `sangath-portal`
   5. Verifies `http://127.0.0.1:3000/api/health`

Your `data/` folder is in `.gitignore`, so updates never wipe accounts, submissions, or uploaded files.

### Quick content edits (no code deploy needed)
Notices, studio documents (`/docs/[slug]`), users/passwords, meeting rooms, and tenders can all be edited directly inside **Console** in your browser.

---

## 4. Maintenance Cheat Sheet

| Task | Command |
| --- | --- |
| Check status | `sudo systemctl status sangath-portal` |
| Check health | `curl http://127.0.0.1:3000/api/health` |
| Live logs | `sudo journalctl -u sangath-portal -f` |
| Last 50 log lines | `sudo journalctl -u sangath-portal -n 50` |
| Restart portal | `sudo systemctl restart sangath-portal` |
| Manual backup | `sudo -u sangath bash scripts/backup-portal.sh` |
| Dependency audit | `cd /opt/vastushilp-portal && pnpm audit --prod` |
| Check disk usage | `du -sh /opt/vastushilp-portal/data /opt/vastushilp-portal/.next` |

### Automated daily backups (cron)
Add via `sudo crontab -u sangath -e`:
```cron
0 2 * * * /opt/vastushilp-portal/scripts/backup-portal.sh >> /var/log/sangath-backup.log 2>&1
```
Backups are saved to `data/backups/<timestamp>/` (`chmod 600` on `portal.db`, verified with `PRAGMA integrity_check;`) and pruned after 30 days (`KEEP_DAYS=30`). **Also copy backups to another drive or NAS periodically** so a single disk failure cannot wipe both live data and backups.

### Quarterly restore drill
```bash
LATEST=$(ls -1d /opt/vastushilp-portal/data/backups/*/ | tail -n 1)
sqlite3 "${LATEST}portal.db" "PRAGMA integrity_check;"
```

### Roll back a bad update
```bash
cd /opt/vastushilp-portal
git log -n 5 --oneline
git checkout <commit-hash>
pnpm install --frozen-lockfile && pnpm build
sudo systemctl restart sangath-portal
```

### Restore the database from a backup
```bash
sudo systemctl stop sangath-portal
cp data/backups/<timestamp>/portal.db data/portal.db
rm -f data/portal.db-wal data/portal.db-shm
chmod 600 data/portal.db
chown sangath:sangath data/portal.db
sudo systemctl start sangath-portal
```
