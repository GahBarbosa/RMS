"use client";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { OperationPanel } from "@/features/management/OperationPanel";
export default function AreaPage() { return <Suspense fallback={<AccessScreen message="Carregando área de trabalho…" />}><AreaContent /></Suspense>; }
function AreaContent() { const { area } = useParams<{ area: string }>(); return <OperationPanel key={area} area={area} />; }
