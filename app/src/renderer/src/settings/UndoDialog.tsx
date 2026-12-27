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
import type { ChangeRow } from './settings-rows'

// The core does not check an added skill, subagent or hook for later edits: its Undo takes the item away as it is now, edits and all, also when
// no other agent has it any more. In a toast that is seconds old; from Settings or ⌘Z the change can be much older, so it asks.
export function UndoDialog({ row, onClose, onUndo }: { row: ChangeRow; onClose: () => void; onUndo: () => void }) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader className="min-w-0">
          <AlertDialogTitle>Undo this change?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {row.text}, {row.age} ago. Undo takes away what was added as it is now, with every edit made since, even if no other agent has it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="lg">Cancel</AlertDialogCancel>
          <AlertDialogAction
            size="lg"
            onClick={(e) => {
              if (e.detail > 1) return
              onClose()
              onUndo()
            }}
          >
            Undo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
