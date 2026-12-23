import { useState } from 'react'
import { MonthNav } from '@/components/month-nav'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useMonthParam } from '@/hooks/use-month-param'
import { MembersPage } from '@/pages/members-page'
import { PairingsPage } from '@/pages/pairings-page'

type Tab = 'foursomes' | 'members'

export default function App() {
  const [month, setMonth] = useMonthParam()
  const [tab, setTab] = useState<Tab>('foursomes')

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="bg-background border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold">Offscript pairings</h1>
            <p className="text-muted-foreground text-sm">Monthly foursomes for Offscript Golf Club</p>
          </div>
          {/* Members aren't per month, so the month picker only shows with the foursomes. */}
          {tab === 'foursomes' && <MonthNav month={month} onChange={setMonth} />}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-4">
          <TabsList>
            <TabsTrigger value="foursomes">Foursomes</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
          </TabsList>
          <TabsContent value="foursomes">
            <PairingsPage month={month} />
          </TabsContent>
          <TabsContent value="members">
            <MembersPage />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
