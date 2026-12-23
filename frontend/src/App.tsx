import { MonthNav } from '@/components/month-nav'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useMonthParam } from '@/hooks/use-month-param'
import { useSearchParam } from '@/hooks/use-search-param'
import { MembersPage } from '@/pages/members-page'
import { PairingsPage } from '@/pages/pairings-page'

const TABS = ['foursomes', 'members'] as const
type Tab = (typeof TABS)[number]
const isTab = (v: string | null): v is Tab => TABS.includes(v as Tab)

// The ring shows only after keyboard use (see lib/input-modality.ts).
const tabTrigger =
  'focus-visible:ring-0 focus-visible:outline-none focus-visible:border-transparent ' +
  'in-data-[input=keyboard]:focus-visible:ring-[3px] in-data-[input=keyboard]:focus-visible:border-ring'

export default function App() {
  const [month, setMonth] = useMonthParam()
  const [tab, setTab] = useSearchParam<Tab>('tab', 'foursomes', isTab)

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
        <Tabs value={tab} onValueChange={(v) => isTab(v) && setTab(v)} className="gap-4">
          <TabsList>
            <TabsTrigger value="foursomes" className={tabTrigger}>
              Foursomes
            </TabsTrigger>
            <TabsTrigger value="members" className={tabTrigger}>
              Members
            </TabsTrigger>
          </TabsList>
          <TabsContent value="foursomes">
            <PairingsPage month={month} />
          </TabsContent>
          <TabsContent value="members">
            <MembersPage month={month} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
