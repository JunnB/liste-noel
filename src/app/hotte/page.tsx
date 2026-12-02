"use client";

import { Basket } from "@/components/Basket";
import { RequireAuth } from "@/components/RequireAuth";

export default function Page() {
  return (
    <RequireAuth>
      <Basket />
    </RequireAuth>
  );
}
