import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { getSession } from "@/lib/auth";
import { sanitizeRichHtml } from "@/lib/format";

export async function POST(req: NextRequest) {
  const { user } = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No Word document provided" }, { status: 400 });
    }

    const name = file.name.toLowerCase();
    if (!name.endsWith(".docx")) {
      return NextResponse.json({ error: "Please upload a .docx Word file" }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Word file exceeds 10 MB limit" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await mammoth.convertToHtml({ buffer });
    const html = sanitizeRichHtml(result.value || "<p></p>");

    return NextResponse.json({
      html,
      titleSuggestion: file.name.replace(/\.docx$/i, "").replace(/[_-]+/g, " ").trim(),
    });
  } catch (err) {
    console.error("DOCX import error:", err);
    return NextResponse.json({ error: "Could not read Word file" }, { status: 500 });
  }
}
