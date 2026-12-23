import { AlertCircle, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useMembers, usePairings, useRegions } from '@/api/hooks'
import { FilterSelect } from '@/components/filter-select'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatHandicap, regionName } from '@/lib/format'
import {
  ALL_MEMBERS,
  filterMembers,
  genderLabel,
  preferenceLabel,
  type MemberFilters,
  type PreferenceFilter,
} from '@/lib/members'
import { formatMonth } from '@/lib/month'

const PREFERENCE_OPTIONS: { value: PreferenceFilter; label: string }[] = [
  { value: 'all', label: 'All preferences' },
  { value: 'any', label: 'Any' },
  { value: 'women_only', label: 'Women only' },
]

interface MembersPageProps {
  /** Used to show which group each member is in that month. */
  month: string
}

export function MembersPage({ month }: MembersPageProps) {
  const members = useMembers()
  const regions = useRegions()
  const pairings = usePairings(month)
  // member id → group position, for the selected month's live run (empty if not generated).
  const groupOf = useMemo(
    () => new Map((pairings.data?.groups ?? []).flatMap((g) => g.members.map((m) => [m.id, g.position] as const))),
    [pairings.data],
  )
  const [filters, setFilters] = useState<MemberFilters>(ALL_MEMBERS)

  const regionNames = useMemo(() => new Map((regions.data ?? []).map((r) => [r.id, r.name])), [regions.data])
  const regionOptions = useMemo(
    () => [
      { value: 'all', label: 'All regions' },
      ...[...regionNames].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label })),
    ],
    [regionNames],
  )
  const visible = useMemo(() => filterMembers(members.data ?? [], filters), [members.data, filters])

  if (members.isPending) {
    return (
      <div role="status" aria-label="Loading members" className="space-y-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
    )
  }

  if (members.isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Couldn't load the members</AlertTitle>
        <AlertDescription>
          <p>{members.error.message}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void members.refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const filtered = filters.region !== 'all' || filters.preference !== 'all'

  return (
    <section aria-label="Members" className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          label="Region"
          value={filters.region}
          options={regionOptions}
          onChange={(region) => setFilters((f) => ({ ...f, region }))}
          className="w-44"
        />
        <FilterSelect
          label="Group preference"
          value={filters.preference}
          options={PREFERENCE_OPTIONS}
          onChange={(preference) => setFilters((f) => ({ ...f, preference }))}
          className="w-44"
        />
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(ALL_MEMBERS)}>
            Clear filters
          </Button>
        )}
        <p className="text-muted-foreground ml-auto text-sm" aria-live="polite">
          Showing {visible.length} of {members.data.length} members
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
          <SearchX className="text-muted-foreground size-7" aria-hidden />
          <p className="font-medium">No members match these filters</p>
        </div>
      ) : (
        <div className="bg-background rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Region</TableHead>
                <TableHead className="text-right">Handicap</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Group preference</TableHead>
                <TableHead>Group in {formatMonth(month)}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell>{regionName(regionNames, m.region)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatHandicap(m.handicap)}</TableCell>
                  <TableCell>{genderLabel(m.gender)}</TableCell>
                  <TableCell>
                    {m.groupPreference === 'women_only' ? (
                      <Badge>{preferenceLabel(m.groupPreference)}</Badge>
                    ) : (
                      <span className="text-muted-foreground">{preferenceLabel(m.groupPreference)}</span>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {groupOf.has(m.id) ? `Group ${groupOf.get(m.id)}` : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}
