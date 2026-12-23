import { MapPin, TriangleAlert, Users } from 'lucide-react'
import type { RunGroup, RunWarning } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatHandicap, groupAreaLabel, plural, regionName, summarizeHandicaps, type RegionNames } from '@/lib/format'
import { cn } from '@/lib/utils'
import { warningLabel, warningsForGroup, warningsForMember } from '@/lib/warnings'

interface GroupCardProps {
  group: RunGroup
  regionNames: RegionNames
  /** All of the run's warnings; the card shows the ones about this group and its members. */
  warnings?: RunWarning[]
}

export function GroupCard({ group, regionNames, warnings = [] }: GroupCardProps) {
  const summary = summarizeHandicaps(group.members)
  const titleId = `group-${group.position}-title`
  const groupWarnings = warningsForGroup(warnings, group)

  return (
    <Card
      id={`group-${group.position}`}
      aria-labelledby={titleId}
      role="region"
      className={cn('scroll-mt-4', groupWarnings.length > 0 && 'border-amber-300 ring-1 ring-amber-200')}
    >
      <CardHeader>
        <CardTitle id={titleId}>Group {group.position}</CardTitle>
        <CardDescription className="flex items-center gap-1" title={`Grouped around ${group.anchorRegion.name}`}>
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          {groupAreaLabel(group.members, regionNames)}
        </CardDescription>
        <CardAction className="flex items-center gap-1.5">
          {groupWarnings.length > 0 && <WarningBadge warnings={groupWarnings} />}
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
                <p className="flex items-center gap-1 font-medium">
                  <span className="truncate">{m.name}</span>
                  <MemberWarning warnings={warningsForMember(warnings, m.id)} />
                </p>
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

function WarningBadge({ warnings }: { warnings: RunWarning[] }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-900" tabIndex={0}>
          <TriangleAlert aria-hidden />
          {plural(warnings.length, 'warning')}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        <ul>
          {warnings.map((w, i) => (
            <li key={i}>{w.message}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  )
}

function MemberWarning({ warnings }: { warnings: RunWarning[] }) {
  if (warnings.length === 0) return null
  const text = warnings.map((w) => `${warningLabel(w.code)}: ${w.message}`).join('. ')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex text-amber-600" role="img" aria-label={text}>
          <TriangleAlert className="size-3.5" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}
