/*
Copyright 2019 Iguazio Systems Ltd.

Licensed under the Apache License, Version 2.0 (the "License") with
an addition restriction as set forth herein. You may not use this
file except in compliance with the License. You may obtain a copy of
the License at http://www.apache.org/licenses/LICENSE-2.0.

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
implied. See the License for the specific language governing
permissions and limitations under the License.

In addition, you may not use the software for any purposes that are
illegal under applicable law, and the grant of the foregoing license
under the Apache 2.0 license is conditioned upon your compliance with
such restriction.
*/
import { useState } from 'react'
import { useBlocker } from 'react-router'

/**
 * Asks before a dialog with unsaved changes is closed, or left with a navigation (e.g. the browser's Back). The same
 * behavior as `useModalBlockHistory`, whose confirmation opens under a nextGen dialog and can't be used there.
 * @param {() => boolean} hasChanges
 * @param {() => void} onClose
 */
export const useUnsavedChangesConfirm = (hasChanges, onClose) => {
  const [isCloseRequested, setIsCloseRequested] = useState(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname && hasChanges()
  )

  const requestClose = () => {
    if (hasChanges()) {
      setIsCloseRequested(true)
    } else {
      onClose()
    }
  }

  const keepEditing = () => {
    setIsCloseRequested(false)
    blocker.reset?.()
  }

  const discardChanges = () => {
    onClose()
    blocker.proceed?.()
  }

  return {
    isConfirmOpen: isCloseRequested || blocker.state === 'blocked',
    requestClose,
    keepEditing,
    discardChanges
  }
}
