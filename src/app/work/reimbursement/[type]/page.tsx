import React from "react";
import { notFound } from "next/navigation";
import { ReimbursementForm, ReimbursementKind } from "@/components/features/ReimbursementForm";

const VALID_TYPES = new Set<ReimbursementKind>(["travel", "food", "material"]);

export default async function DedicatedReimbursementPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = await params;
  if (!VALID_TYPES.has(type as ReimbursementKind)) {
    notFound();
  }
  return <ReimbursementForm kind={type as ReimbursementKind} />;
}
