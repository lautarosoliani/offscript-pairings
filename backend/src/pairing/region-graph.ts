import type { Region } from "../domain/types.js";

export class RegionGraph {
  private readonly neighbors = new Map<string, Set<string>>();

  constructor(regions: Region[]) {
    for (const r of regions) this.neighbors.set(r.id, new Set(r.neighbors));
  }

  neighborsOf(regionId: string): string[] {
    return [...(this.neighbors.get(regionId) ?? [])].sort();
  }

  /** The anchor region plus its direct neighbors. */
  zone(anchor: string): Set<string> {
    return new Set([anchor, ...this.neighborsOf(anchor)]);
  }

  /** True when every region is the anchor or one of its neighbors. */
  fitsAnchor(anchor: string, regionIds: Iterable<string>): boolean {
    const zone = this.zone(anchor);
    for (const id of regionIds) if (!zone.has(id)) return false;
    return true;
  }
}
