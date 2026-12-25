import { writeFileSync } from "node:fs";

const ITER = 50000;
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

async function hashPw(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${ITER}$${hex(salt)}$${hex(bits)}`;
}

const accounts = [
  ["su@cryptera.in", "Super User", "Superuser", "su", "Super@2027"],
  ["vp@cryptera.in", "Vice President", "Vice President", "admin", "Welcome@2024"],
  ["pres@cryptera.in", "President", "President", "admin", "Welcome@2024"],
  ["sec@cryptera.in", "Secretary", "Secretary", "admin", "Welcome@2024"],
  ["jsec@cryptera.in", "Joint Secretary", "Joint Secretary", "admin", "Welcome@2024"],
  ["tech@cryptera.in", "Technical Head", "Technical Head", "admin", "Welcome@2024"],
  ["jtech@cryptera.in", "Joint Technical Head", "Joint Technical Head", "admin", "Welcome@2024"],
  ["nontech@cryptera.in", "Non Technical Head", "Non Technical Head", "admin", "Welcome@2024"],
  ["coord@cryptera.in", "Event Coordinators", "Event Coordinators", "admin", "Welcome@2024"],
];

const lines = [];
for (const [email, name, desig, role, pw] of accounts) {
  const h = await hashPw(pw);
  lines.push(`INSERT OR IGNORE INTO users (email, name, designation, role, password_hash) VALUES ('${email}', '${name}', '${desig}', '${role}', '${h}');`);
}

const verifyHash = await hashPw("Verify@2027");
lines.push(`INSERT OR IGNORE INTO settings (key, value) VALUES ('payment_verify_pw', '${verifyHash}');`);

writeFileSync("migrations/0002_seed.sql", lines.join("\n") + "\n");
console.log("Created migrations/0002_seed.sql");