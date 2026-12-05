type Announcement = { message?: string; archived?: boolean; type?: string; timestamp?: string };
type Probe = { success?: boolean; timestamp?: string };
type Endpoint = { key?: string; results?: Probe[] };

export function classify(
  config: { announcements?: Announcement[] },
  endpoints: Endpoint[],
  now = Date.now(),
): "affected" | "healthy" | "unknown" {
  if (!Array.isArray(config?.announcements) || !Array.isArray(endpoints)) return "unknown";
  const announced = config.announcements.some(({ message, archived, type, timestamp }) => {
    if (archived !== false || !["warning", "danger", "degraded", "outage", "incident"].includes(type ?? "") ||
        typeof message !== "string" || !(Date.parse(timestamp ?? "") <= now)) return false;
    return /(?:terminal|kartenzahlung|card payment|payment device)/i.test(message) &&
      /(?:affected|outage|offline|cannot process|degrad|beeinträchtigt|ausfall|störung)/i.test(message) &&
      !/(?:not affected|unaffected|nicht betroffen|working normally|keep working|resolved|behoben|reconnect|planned maintenance|scheduled maintenance)/i.test(message);
  });
  const terminal = endpoints.find(endpoint => endpoint.key === "backend_terminals-↔-cp");
  const latest = (terminal?.results ?? [])
    .map(result => ({time:Date.parse(result.timestamp ?? ""), success:result.success}))
    .filter(result => Number.isFinite(result.time) && result.time <= now + 60_000 && typeof result.success === "boolean")
    .sort((a,b) => b.time-a.time)
    .slice(0,3);
  const recent = latest.length === 3 && now - latest[0].time < 5*60_000 &&
    now - latest[2].time < 10*60_000 && latest[0].time - latest[2].time >= 45_000;
  if (announced || (recent && latest.every(result => !result.success))) return "affected";
  if (recent && latest.every(result => result.success)) return "healthy";
  return "unknown";
}


// Nayax's status page lists separate transaction and connectivity components per region.
const nayaxComponents = new Set(["pdffdl8w4cfq", "mv34zbh5p5xj", "gk1bmtv26npb", "7rk0r22vq4hx"]);
const affectedStates = new Set(["degraded_performance", "partial_outage", "major_outage"]);
type Component = { id: string; status: string };
type NayaxIncident = { status: string; impact?: string; components?: Component[] };

export function classifyNayax(summary: { components?: Component[]; incidents?: NayaxIncident[] }) {
  if (!Array.isArray(summary?.components) || !Array.isArray(summary?.incidents)) return "unknown";
  const relevant = summary.components.filter(component => nayaxComponents.has(component.id));
  const active = summary.incidents.some(incident =>
    ["investigating", "identified", "monitoring"].includes(incident.status) &&
    incident.impact !== "maintenance" && incident.impact !== "none" &&
    incident.components?.some(component => nayaxComponents.has(component.id) &&
      (affectedStates.has(component.status) || incident.status !== "monitoring"))
  );
  if (active || relevant.some(component => affectedStates.has(component.status))) return "affected";
  if (relevant.length === nayaxComponents.size && relevant.every(component => component.status === "operational")) return "healthy";
  return "unknown";
}
