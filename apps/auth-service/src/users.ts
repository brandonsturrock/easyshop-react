import type { User } from "@easyshop/shared";

/**
 * Six seeded demo users. All share the same demo password, taken from
 * AUTH_DEMO_PASSWORD (default "easyshop") — see login handler.
 */
export const demoUsers: User[] = [
  { id: "usr-001", email: "ava.chen@example.com", firstName: "Ava", lastName: "Chen" },
  { id: "usr-002", email: "marcus.webb@example.com", firstName: "Marcus", lastName: "Webb" },
  { id: "usr-003", email: "priya.patel@example.com", firstName: "Priya", lastName: "Patel" },
  { id: "usr-004", email: "liam.oconnor@example.com", firstName: "Liam", lastName: "O'Connor" },
  { id: "usr-005", email: "sofia.torres@example.com", firstName: "Sofia", lastName: "Torres" },
  { id: "usr-006", email: "noah.kim@example.com", firstName: "Noah", lastName: "Kim" },
];

export function getUserByEmail(email: string): User | undefined {
  const lower = email.trim().toLowerCase();
  return demoUsers.find((u) => u.email.toLowerCase() === lower);
}

export function getUserById(id: string): User | undefined {
  return demoUsers.find((u) => u.id === id);
}
