import { MapPin, Users } from 'lucide-react'
import type { RunGroup } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatHandicap, regionName, summarizeHandicaps, type RegionNames } from '@/lib/format'

interface GroupCardProps {
  group: RunGroup
  regionNames: RegionNames
}

export function GroupCard({ group, regionNames }: GroupCardProps) {
  const summary = summarizeHandicaps(group.members)
  const titleId = `group-${group.position}-title`

  return (
    <Card aria-labelledby={titleId} role="region">
      <CardHeader>
        <CardTitle id={titleId}>Group {group.position}</CardTitle>
        <CardDescription className="flex items-center gap-1">
          <MapPin className="size-3.5" aria-hidden />
          {group.anchorRegion.name} area
        </CardDescription>
        <CardAction className="flex items-center gap-1.5">
          {group.womenOnly && <Badge>Women only</Badge>}
          <Badge variant="outline" aria-label={`${group.members.length} players`}>
            <Users aria-hidden />
            {group.members.length}
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-3">
        <ul className="divide-y text-sm">
          {group.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-1.5">
              <div className="min-w-0">
                <p className="truncate font-medium">{m.name}</p>
                <p className="text-muted-foreground text-xs">{regionName(regionNames, m.region)}</p>
              </div>
              <span
                className="text-muted-foreground tabular-nums"
                aria-label={m.handicap === null ? 'Handicap unknown' : `Handicap ${formatHandicap(m.handicap)}`}
              >
                {formatHandicap(m.handicap)}
              </span>
            </li>
          ))}
        </ul>

        <p className="text-muted-foreground flex justify-between border-t pt-2 text-xs">
          <span>Average handicap</span>
          <span className="tabular-nums">
            {formatHandicap(summary.average)}
            {summary.average !== null && summary.known < summary.total && (
              <> ({summary.known} of {summary.total} known)</>
            )}
          </span>
        </p>
      </CardContent>
    </Card>
  )
}
