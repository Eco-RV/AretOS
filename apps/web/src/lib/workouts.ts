"use client";

import { createLocalStore } from "./local-store";
import type { Workout } from "./sample";

// Entrenos registrados por el usuario. Por ahora viven en el navegador.
const store = createLocalStore<Workout[]>("aret:workouts", []);

export const useWorkouts = store.use;

export function addWorkout(w: Workout) {
  store.set([...store.get(), { ...w, id: crypto.randomUUID() }]);
}

export function clearWorkouts() {
  store.set(null);
}
