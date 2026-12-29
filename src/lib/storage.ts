import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export interface StoredFileMeta {
  storageType: "local" | "gdrive";
  storageKey: string;
  sizeBytes: number;
  mimeType: string;
  originalName: string;
}

export interface StorageAdapter {
  saveFile(buffer: Buffer, originalName: string, mimeType: string, folder?: string): StoredFileMeta;
  getAbsolutePath(storageKey: string): string;
  exists(storageKey: string): boolean;
  deleteFile(storageKey: string): void;
}

export function getDataDir(): string {
  const configured = process.env.DATA_DIR || path.join(process.cwd(), "data", "files");
  const abs = path.resolve(configured);
  if (!fs.existsSync(abs)) fs.mkdirSync(abs, { recursive: true });
  return abs;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "file";
}

export class LocalDiskAdapter implements StorageAdapter {
  saveFile(buffer: Buffer, originalName: string, mimeType: string, folder = "uploads"): StoredFileMeta {
    const base = getDataDir();
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "uploads";
    const targetDir = path.join(base, safeFolder);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    const unique = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}-${sanitizeFileName(originalName)}`;
    const storageKey = path.posix.join(safeFolder, unique);
    const fullPath = path.join(base, safeFolder, unique);
    fs.writeFileSync(fullPath, buffer);

    return {
      storageType: "local",
      storageKey,
      sizeBytes: buffer.byteLength,
      mimeType: mimeType || "application/octet-stream",
      originalName,
    };
  }

  getAbsolutePath(storageKey: string): string {
    if (!storageKey || storageKey.trim() === "" || storageKey === "." || storageKey === "..") {
      throw new Error("Invalid storage path");
    }
    const base = path.resolve(getDataDir());
    const resolved = path.resolve(base, storageKey);
    if (!resolved.startsWith(base + path.sep)) {
      throw new Error("Invalid storage path");
    }
    return resolved;
  }

  exists(storageKey: string): boolean {
    try {
      return fs.existsSync(this.getAbsolutePath(storageKey));
    } catch {
      return false;
    }
  }

  deleteFile(storageKey: string): void {
    try {
      const abs = this.getAbsolutePath(storageKey);
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch {
      // ignore missing file on cleanup
    }
  }
}

export const storage: StorageAdapter = new LocalDiskAdapter();
