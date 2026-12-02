"use client";

import { useParams } from "next/navigation";
import { JoinView } from "@/components/JoinView";

export default function Page() {
  const { code } = useParams<{ code: string }>();
  return <JoinView code={decodeURIComponent(code)} />;
}
