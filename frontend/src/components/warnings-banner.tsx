import { TriangleAlert } from 'lucide-react'
import type { RunGroup, RunWarning } from '@/api/types'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { plural } from '@/lib/format'
import { groupPositionOf, warningLabel } from '@/lib/warnings'

interface WarningsBannerProps {
  warnings: RunWarning[]
  groups: RunGroup[]
}

/** Lists every rule the algorithm had to relax for this run (README, case 5). Renders nothing when there are none. */
export function WarningsBanner({ warnings, groups }: WarningsBannerProps) {
  if (warnings.length === 0) return null

  return (
    <Alert className="border-amber-300 bg-amber-50 text-amber-950 *:[svg]:text-amber-600">
      <TriangleAlert />
      <AlertTitle>{plural(warnings.length, 'rule')} relaxed so everyone gets placed</AlertTitle>
      <AlertDescription className="text-amber-900">
        <ul className="mt-1 space-y-1.5">
          {warnings.map((w, i) => {
            const position = groupPositionOf(w, groups)
            return (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Badge variant="outline" className="border-amber-300 bg-white text-amber-900">
                  {warningLabel(w.code)}
                </Badge>
                <span>{w.message}</span>
                {position !== null && (
                  <a href={`#group-${position}`} className="font-medium underline underline-offset-2">
                    Go to group {position}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
