# Sangath Studio Portal — Mac mini Setup (Simple Guide, No Docker)

Plain **Node.js 22 + macOS `launchd`**. Zero Docker, ~500 MB app footprint + your `data/` folder.

---

## 1. One-time Mac mini Settings
1. **System Settings -> Energy** (or **Battery / Power**):
   - Turn ON **Prevent automatic sleeping when display is off**.
   - Turn ON **Start up automatically after a power failure**.
2. **System Settings -> Network -> Ethernet**:
   - Give the Mac mini a **fixed IP** (or reserve one on the router).
   - Write down that IP — office PCs will open `http://<IP>:3000`.
3. **System Settings -> Users & Groups -> Login Options**:
   - Turn ON **Automatic login** so the portal auto-starts even after a power cut.

---

## 2. Install Node.js 22
Download and install **Node.js 22 LTS** from https://nodejs.org (or run `brew install node@22` if Homebrew is installed).

---

## 3. Download the Portal & Copy Your Data
Open **Terminal** on the Mac mini:
```bash
git clone https://github.com/Jalpan04/vastushilp-portal.git ~/sangath-portal
cd ~/sangath-portal
```

If moving from your Windows PC:
1. Stop the portal on Windows first.
2. Copy `data/portal.db` and `data/files/` into `~/sangath-portal/data/`.
3. Optional: copy `Graphics & Communication/` into `~/sangath-portal/Graphics & Communication/`.

---

## 4. Run One Command to Finish Everything
```bash
cd ~/sangath-portal
bash scripts/mac-setup.sh
```
This automatically:
- Creates `.env` with a random secret key (locked to your user only).
- Asks if you want to lock `HOST` to your **wired Ethernet IP** (so Wi-Fi can't access it).
- Installs packages and builds the portal.
- Turns on **auto-start** (`launchd`) so it runs 24/7 and restarts if it ever crashes.
- Schedules **daily 2:00 AM backups** (integrity-checked, auto-deletes backups older than 30 days).
- Checks `/api/health` and prints the office URL.

---

## 5. Everyday Maintenance

| Task | Command |
| --- | --- |
| Update to latest code | `cd ~/sangath-portal && bash scripts/update-server.sh` |
| Check if running | `launchctl print gui/$(id -u)/com.sangath.portal \| grep state` |
| Restart portal | `launchctl kickstart -k gui/$(id -u)/com.sangath.portal` |
| Stop portal | `launchctl bootout gui/$(id -u)/com.sangath.portal` |
| View live logs | `tail -f ~/sangath-portal/data/logs/portal.log` |
| View error logs | `tail -n 50 ~/sangath-portal/data/logs/portal-error.log` |
| Manual backup | `bash ~/sangath-portal/scripts/backup-portal.sh` |

*(Optional)* Copy `~/sangath-portal/data/backups/` to the QNAP NAS periodically so a dead drive never loses backups.
