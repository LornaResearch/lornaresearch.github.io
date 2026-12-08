/** CVSS 4.0 base metrics, decoded for display. Only the base vector is supported. */
const impact = { H: "High", L: "Low", N: "None" };

const METRICS: Record<string, { label: string; group: string; values: Record<string, string> }> = {
  AV: { label: "Attack vector", group: "Exploitability", values: { N: "Network", A: "Adjacent", L: "Local", P: "Physical" } },
  AC: { label: "Attack complexity", group: "Exploitability", values: { L: "Low", H: "High" } },
  AT: { label: "Attack requirements", group: "Exploitability", values: { N: "None", P: "Present" } },
  PR: { label: "Privileges required", group: "Exploitability", values: { N: "None", L: "Low", H: "High" } },
  UI: { label: "User interaction", group: "Exploitability", values: { N: "None", P: "Passive", A: "Active" } },
  VC: { label: "Confidentiality", group: "Vulnerable system", values: impact },
  VI: { label: "Integrity", group: "Vulnerable system", values: impact },
  VA: { label: "Availability", group: "Vulnerable system", values: impact },
  SC: { label: "Confidentiality", group: "Subsequent systems", values: impact },
  SI: { label: "Integrity", group: "Subsequent systems", values: impact },
  SA: { label: "Availability", group: "Subsequent systems", values: impact },
};

export interface CvssMetric {
  key: string;
  label: string;
  group: string;
  value: string;
  code: string;
}

export function parseCvss4(vector: string): CvssMetric[] {
  const [prefix, ...parts] = vector.split("/");
  if (prefix !== "CVSS:4.0") throw new Error(`Not a CVSS 4.0 vector: ${vector}`);
  return parts.map((part) => {
    const [key, code] = part.split(":");
    const m = METRICS[key];
    const value = m?.values[code];
    if (!m || !value) throw new Error(`Unknown CVSS 4.0 metric: ${part}`);
    return { key, label: m.label, group: m.group, value, code };
  });
}
