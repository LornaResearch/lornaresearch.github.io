// Run: npm test
import assert from "node:assert/strict";
import { parseCvss4 } from "./cvss.ts";

const m = parseCvss4("CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:L/SC:N/SI:N/SA:N");
assert.equal(m.length, 11);
assert.deepEqual(m[0], { key: "AV", label: "Attack vector", group: "Exploitability", value: "Network", code: "N" });
assert.equal(m.find((x) => x.key === "VC")?.value, "Low");
assert.equal(m.find((x) => x.key === "SA")?.group, "Subsequent systems");
assert.throws(() => parseCvss4("CVSS:3.1/AV:N"));
assert.throws(() => parseCvss4("CVSS:4.0/AV:X"));
console.log("cvss: ok");
