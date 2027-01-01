import type { ReactNode } from "react";

// Each job already has one card in the home grid. A second "Your work" list
// repeated conflicts and handoff, which is a long scroll on a shared phone.
// This block is only the PIN form and the phone card.

export function TeacherHome({ pin, phone }: { pin: ReactNode; phone: ReactNode }) {
  // PIN and device tools moved to Account management and Device & offline.
  void pin;
  void phone;
  return null;
}
