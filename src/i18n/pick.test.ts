import assert from "node:assert/strict";
import { pick } from "./pick.ts";

assert.deepEqual(pick("CVE-2026-146587", "fr"), { text: "CVE-2026-146587", lang: null });
assert.deepEqual(pick({ en: "Hello", fr: "Bonjour" }, "fr"), { text: "Bonjour", lang: "fr" });
assert.deepEqual(pick({ fr: "Bonjour" }, "en"), { text: "Bonjour", lang: "fr" });
assert.deepEqual(pick({}, "en"), { text: "", lang: null });
console.log("pick: ok");
