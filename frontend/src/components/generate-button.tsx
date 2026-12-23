import { Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useGeneratePairings } from '@/api/hooks'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { formatMonth } from '@/lib/month'

interface GenerateButtonProps {
  month: string
  /** True when the month already has groups: generating again replaces them, so ask first. */
  hasRun: boolean
}

export function GenerateButton({ month, hasRun }: GenerateButtonProps) {
  const generate = useGeneratePairings(month)
  const [confirming, setConfirming] = useState(false)

  const run = () => {
    setConfirming(false)
    generate.mutate()
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={() => (hasRun ? setConfirming(true) : run())} disabled={generate.isPending}>
        {generate.isPending ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : hasRun ? (
          <RefreshCw aria-hidden />
        ) : (
          <Sparkles aria-hidden />
        )}
        {generate.isPending ? 'Generating…' : hasRun ? 'Regenerate' : 'Generate groups'}
      </Button>

      {generate.isError && (
        <p role="alert" className="text-destructive text-sm">
          Couldn't generate: {generate.error.message}
        </p>
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace the groups for {formatMonth(month)}?</AlertDialogTitle>
            <AlertDialogDescription>
              New groups will be generated from the current members. The current groups stop being shown but are
              kept in the history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={run}>Regenerate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
