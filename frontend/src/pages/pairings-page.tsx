import { AlertCircle, CalendarX } from 'lucide-react'
import { useMemo } from 'react'
import { usePairings, useRegions } from '@/api/hooks'
import type { PairingRun } from '@/api/types'
import { GenerateButton } from '@/components/generate-button'
import { GroupCard } from '@/components/group-card'
import { WarningsBanner } from '@/components/warnings-banner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { plural, type RegionNames } from '@/lib/format'
import { formatMonth } from '@/lib/month'

interface PairingsPageProps {
  month: string
}

export function PairingsPage({ month }: PairingsPageProps) {
  const pairings = usePairings(month)
  const regions = useRegions()
  // Region names are a nicety: if they fail to load, cards fall back to region ids.
  const regionNames: RegionNames = useMemo(
    () => new Map((regions.data ?? []).map((r) => [r.id, r.name])),
    [regions.data],
  )

  if (pairings.isPending) return <LoadingGrid />

  if (pairings.isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Couldn't load the groups for {formatMonth(month)}</AlertTitle>
        <AlertDescription>
          <p>{pairings.error.message}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void pairings.refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (pairings.data === null) return <EmptyState month={month} />

  return <GroupGrid month={month} run={pairings.data} regionNames={regionNames} />
}

function GroupGrid({ month, run, regionNames }: { month: string; run: PairingRun; regionNames: RegionNames }) {
  const players = run.groups.reduce((n, g) => n + g.members.length, 0)
  const generated = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(run.createdAt),
  )
  return (
    <section aria-label="Groups" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-muted-foreground pt-2 text-sm">
          {plural(players, 'player')} in {plural(run.groups.length, 'group')} · generated {generated}
        </p>
        <GenerateButton month={month} hasRun />
      </div>
      <WarningsBanner warnings={run.warnings} groups={run.groups} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {run.groups.map((g) => (
          <GroupCard key={g.position} group={g} regionNames={regionNames} warnings={run.warnings} />
        ))}
      </div>
    </section>
  )
}

function EmptyState({ month }: { month: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-12 text-center">
      <CalendarX className="text-muted-foreground size-8" aria-hidden />
      <h2 className="font-medium">No groups for {formatMonth(month)} yet</h2>
      <p className="text-muted-foreground text-sm">Generate them to see this month's foursomes.</p>
      <div className="mt-2">
        <GenerateButton month={month} hasRun={false} />
      </div>
    </div>
  )
}

function LoadingGrid() {
  return (
    <div role="status" aria-label="Loading groups" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-64 rounded-xl" />
      ))}
    </div>
  )
}
