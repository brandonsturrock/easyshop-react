import type { User } from "@easyshop/shared";
/**
 * Six seeded demo users. All share the same demo password, taken from
 * AUTH_DEMO_PASSWORD (default "easyshop") — see login handler.
 */
export declare const demoUsers: User[];
export declare function getUserByEmail(email: string): User | undefined;
export declare function getUserById(id: string): User | undefined;
