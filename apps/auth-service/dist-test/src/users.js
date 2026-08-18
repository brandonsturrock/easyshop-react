"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.demoUsers = void 0;
exports.getUserByEmail = getUserByEmail;
exports.getUserById = getUserById;
/**
 * Six seeded demo users. All share the same demo password, taken from
 * AUTH_DEMO_PASSWORD (default "easyshop") — see login handler.
 */
exports.demoUsers = [
    { id: "usr-001", email: "ava.chen@example.com", firstName: "Ava", lastName: "Chen" },
    { id: "usr-002", email: "marcus.webb@example.com", firstName: "Marcus", lastName: "Webb" },
    { id: "usr-003", email: "priya.patel@example.com", firstName: "Priya", lastName: "Patel" },
    { id: "usr-004", email: "liam.oconnor@example.com", firstName: "Liam", lastName: "O'Connor" },
    { id: "usr-005", email: "sofia.torres@example.com", firstName: "Sofia", lastName: "Torres" },
    { id: "usr-006", email: "noah.kim@example.com", firstName: "Noah", lastName: "Kim" },
];
function getUserByEmail(email) {
    const lower = email.trim().toLowerCase();
    return exports.demoUsers.find((u) => u.email.toLowerCase() === lower);
}
function getUserById(id) {
    return exports.demoUsers.find((u) => u.id === id);
}
//# sourceMappingURL=users.js.map