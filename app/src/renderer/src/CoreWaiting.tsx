// The bar under the page header while the core does not answer: what is going on, and the way out. The app never restarts the
// core by itself, because a write it is in the middle of may or may not happen.
import { useEffect, useState } from 'react'
import type { CoreWait } from '@shared/methods'
import { Button } from '@/components/ui/button'

export function CoreWaiting() {
  const [wait, setWait] = useState<CoreWait>({ waiting: false, write: false })
  useEffect(() => window.winch.onWait(setWait), [])
  return (
    <div aria-live="polite" data-slot="core-waiting">
      {wait.waiting && (
        <div className="flex items-center justify-between gap-4 border-b bg-card px-5 py-2.5">
          <p className="flex min-w-0 items-baseline gap-2.5">
            <span className="size-1.5 shrink-0 -translate-y-px rounded-full bg-warn" aria-hidden />
            <span>
              SpaceVibe is still waiting for its core.{' '}
              <span className="text-muted-foreground">
                {wait.write ? 'A change is not finished. If you restart, look at Changes in Settings to see whether it happened.' : 'You can keep waiting, or restart it. Your files stay as they are.'}
              </span>
            </span>
          </p>
          <Button variant="outline" onClick={() => void window.winch.restartCore()}>
            Restart Core
          </Button>
        </div>
      )}
    </div>
  )
}
