import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { extractFilePreview } from "@/lib/file-preview";

const TEMPLATES_DIR = path.join(process.cwd(), "public", "templates");

export async function GET(req: NextRequest) {
  const name = path.basename((req.nextUrl.searchParams.get("name") || "").trim());
  if (!name || name.includes("..")) {
    return NextResponse.json({ error: "Invalid template name." }, { status: 400 });
  }
  const absPath = path.join(TEMPLATES_DIR, name);
  if (!absPath.startsWith(TEMPLATES_DIR) || !fs.existsSync(absPath)) {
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
