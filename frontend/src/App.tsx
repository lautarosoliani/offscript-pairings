import { MonthNav } from '@/components/month-nav'
import { useMonthParam } from '@/hooks/use-month-param'
import { PairingsPage } from '@/pages/pairings-page'

export default function App() {
  const [month, setMonth] = useMonthParam()

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="bg-background border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold">Offscript pairings</h1>
            <p className="text-muted-foreground text-sm">Monthly foursomes for Offscript Golf Club</p>
          </div>
          <MonthNav month={month} onChange={setMonth} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">
        <PairingsPage month={month} />
      </main>
    </div>
  )
}
