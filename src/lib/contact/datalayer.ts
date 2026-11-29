import { trackMetaEvent } from "@/lib/meta-pixel";

type DataLayerEvent = Record<string, unknown>;

export function pushDataLayer(event: DataLayerEvent) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: DataLayerEvent[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push(event);

  const name = event.event;
  if (typeof name === "string") {
    const safeParams: Record<string, string | number | undefined> = {};
    for (const key of ["lead_id", "event_id", "servicio", "plan", "step", "channel", "location"]) {
      const value = event[key];
      if (typeof value === "string" || typeof value === "number") safeParams[key] = value;
    }
    trackMetaEvent(name, safeParams);
  }
}
