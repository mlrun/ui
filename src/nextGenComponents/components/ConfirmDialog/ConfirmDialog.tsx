import { type ReactNode } from 'react'

import { Button } from '../../ui/button'
import {
  APP_OVERLAY_CLASSES,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../../ui/dialog'

export type ConfirmDialogProps = {
  open: boolean
  title: string
  message: ReactNode
  cancelLabel?: string
  confirmLabel?: string
  confirmVariant?: 'default' | 'destructive'
  /** The confirm action is in progress: the buttons are disabled and the dialog can't be closed */
  loading?: boolean
  onCancel: () => void
  onConfirm: () => void
}

// A controlled confirmation in the look of the app's confirmations (igz-controls ConfirmDialog, e.g. the
// openDeleteConfirmPopUp ones): a compact box with no divider, the title, the message, the buttons on the right
const ConfirmDialog = ({
  open,
  title,
  message,
  cancelLabel = 'Cancel',
  confirmLabel = 'Confirm',
  confirmVariant = 'default',
  loading = false,
  onCancel,
  onConfirm
}: ConfirmDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={isOpen => !isOpen && !loading && onCancel()}>
      <DialogContent
        className="w-[477px] max-w-[90vw] [&_[data-slot=dialog-close]_svg]:size-6 gap-[15px] border-0 p-5 outline-none"
        overlayClassName={APP_OVERLAY_CLASSES}
        data-testid="confirm-dialog"
      >
        <DialogHeader className="border-b-0 p-0 pr-8">
          <DialogTitle className="m-0 text-2xl font-normal leading-7 tracking-normal">
            {title}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="my-0 px-0">
          <DialogDescription
            // a long word (e.g. a name with no spaces) wraps instead of being cut
            className="m-0 text-[15px] leading-6 text-igz-primary wrap-break-word"
          >
            {message}
          </DialogDescription>
        </DialogBody>
        <DialogFooter className="gap-2.5 px-0 pt-1 pb-0 sm:space-x-0">
          <Button
            variant="secondary"
            className="min-w-[90px]"
            disabled={loading}
            onClick={onCancel}
            data-testid="confirm-dialog-cancel"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            className="min-w-[90px]"
            disabled={loading}
            onClick={onConfirm}
            data-testid="confirm-dialog-confirm"
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ConfirmDialog
