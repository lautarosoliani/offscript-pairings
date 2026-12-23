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

  /** Number of hops between two regions; Infinity when they aren't connected. */
  distance(from: string, to: string): number {
    if (from === to) return 0;
    const seen = new Set([from]);
    let frontier = [from];
    for (let hops = 1; frontier.length > 0; hops++) {
      const next: string[] = [];
      for (const region of frontier) {
        for (const n of this.neighborsOf(region)) {
          if (n === to) return hops;
          if (!seen.has(n)) {
            seen.add(n);
            next.push(n);
          }
        }
      }
      frontier = next;
    }
    return Infinity;
  }
}
