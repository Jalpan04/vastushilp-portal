To start the portal on Mac mini, open the 'sangath-portal' folder in Terminal and run:
  chmod +x "Setup Mac.command" scripts/*.sh && bash scripts/mac-setup.sh

Office link (same for Mac and Windows):
  http://<Mac-IP>:3000  (printed at the end of setup — lock the IP with a router DHCP reservation)
  On the host Mac itself: http://localhost:3000
  On other Macs, if Chrome shows an offline error, enable Google Chrome under:
  System Settings -> Privacy & Security -> Local Network

If Node.js is missing, install Node.js 22 LTS from https://nodejs.org and run setup again.
If pnpm install hits a permission error, run: sudo npm install -g pnpm
If pnpm pauses build scripts for better-sqlite3 or sharp, run: pnpm approve-builds
If you see a C++ / better-sqlite3 compile error, run: xcode-select --install

Default logins (password: 1234 — change after login):
Admins: Raghuveer, Jalpan
Employees: Chehara, Hiren Parmar, Jacob, Kshitij W, Kunal, Rajesh, Rama, Yash G
