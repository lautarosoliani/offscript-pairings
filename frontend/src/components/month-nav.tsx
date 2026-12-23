import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatMonth, shiftMonth } from '@/lib/month'

interface MonthNavProps {
  month: string
  onChange: (month: string) => void
}

export function MonthNav({ month, onChange }: MonthNavProps) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Month">
      <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft />
      </Button>
      <span className="min-w-32 text-center font-medium tabular-nums" aria-live="polite">
        {formatMonth(month)}
      </span>
      <Button variant="outline" size="icon" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronRight />
      </Button>
    </div>
  )
}
