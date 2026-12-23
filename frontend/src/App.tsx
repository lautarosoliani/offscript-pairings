import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export default function App() {
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Offscript pairings</h1>
      <div className="flex items-center gap-2">
        <Button>Generate</Button>
        <Badge>Women only</Badge>
      </div>
    </main>
  )
}
