import { trackMarketingEvent } from "../marketing-tracking";

type DataLayerEvent = Record<string, unknown>;

export function pushDataLayer(event: DataLayerEvent) {
  if (typeof event.event === "string") trackMarketingEvent(event.event, event);
}
