#!/usr/bin/env python3
"""Build a small code-only update ZIP (never includes data/, .env, or Graphics & Communication/)."""

import os
import stat
import sys
import time
import zipfile

APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ZIP = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(APP_DIR), "sangath-update.zip")

INCLUDE_DIRS = ["src", "public", "scripts", "Templates"]
INCLUDE_FILES = [
    ".gitignore",
    ".env.example",
    "next.config.ts",
    "next-env.d.ts",
    "package.json",
    "pnpm-lock.yaml",
    "tsconfig.json",
    "FORMAT_STANDARDS_VSS.md",
    "MAC_SETUP.md",
    "DEPLOY.md",
    "README.txt",
    "Setup Mac.command",
    "Update Mac.command",
]

def add_file(zf: zipfile.ZipFile, disk: str, arc: str) -> None:
    with open(disk, "rb") as f:
        data = f.read()
    info = zipfile.ZipInfo(arc, date_time=time.localtime(os.path.getmtime(disk))[:6])
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = 3
    mode = 0o755 if arc.endswith((".sh", ".command")) else 0o644
    info.external_attr = (stat.S_IFREG | mode) << 16
    zf.writestr(info, data)

count = 0
with zipfile.ZipFile(OUT_ZIP, "w", allowZip64=True) as zf:
    for rel in INCLUDE_FILES:
        disk = os.path.join(APP_DIR, rel)
        if os.path.isfile(disk):
            add_file(zf, disk, rel.replace("\\", "/"))
            count += 1
    for folder in INCLUDE_DIRS:
        root_dir = os.path.join(APP_DIR, folder)
        if not os.path.isdir(root_dir):
            continue
        for dirpath, _, filenames in os.walk(root_dir):
            for name in sorted(filenames):
                if name in (".DS_Store", "Thumbs.db") or name.endswith(".log"):
                    continue
                disk = os.path.join(dirpath, name)
                arc = os.path.relpath(disk, APP_DIR).replace(os.sep, "/")
                add_file(zf, disk, arc)
                count += 1

with zipfile.ZipFile(OUT_ZIP, "r") as zchk:
    bad = zchk.testzip()
    if bad is not None:
        raise SystemExit(f"Corrupt ZIP entry: {bad}")

size_mb = os.path.getsize(OUT_ZIP) / (1024 * 1024)
print(f"Created {OUT_ZIP} ({count} files, {size_mb:.2f} MB) — excludes data/, .env, Graphics & Communication/")
