import { Suspense } from "react";
import { WeekView } from "@/components/week-view";

export default function MiSemana() {
  return (
    <Suspense>
      <WeekView />
    </Suspense>
  );
}
