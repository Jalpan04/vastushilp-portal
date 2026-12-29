import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { requireGate } from "@/lib/auth";
import { extractFilePreview } from "@/lib/file-preview";

const TEMPLATES_DIR = path.resolve(process.cwd(), "public", "templates");

export async function GET(req: NextRequest) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const raw = (req.nextUrl.searchParams.get("name") || "").trim();
  const name = path.basename(raw);
  if (!name || name === "." || name === ".." || name.includes("..")) {
    return NextResponse.json({ error: "Invalid template name." }, { status: 400 });
  }
  const absPath = path.resolve(TEMPLATES_DIR, name);
  if (!absPath.startsWith(TEMPLATES_DIR + path.sep) || !fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    return NextResponse.json({ error: "Template not found." }, { status: 404 });
  }
  try {
    const preview = await extractFilePreview(absPath, name);
    return NextResponse.json({ preview });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate preview." },
      { status: 500 }
    );
  }
}
