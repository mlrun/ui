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
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { useDispatch } from 'react-redux'

import projectsApi from '../../../../../api/projects-api'
import { TRUSTED_ISSUERS_TEXTS as TEXTS } from '../trustedIssuers.constants'
import {
  showErrorNotification,
  showSuccessNotification
} from 'igz-controls/utils/notification.util'

// `issuer` is kept after the confirmation closes, so its message stays while it fades out
const initialState = { issuer: null, isConfirmOpen: false, isDeleting: false }

const deleteReducer = (state, action) => {
  switch (action.type) {
    case 'request':
      return { issuer: action.issuer, isConfirmOpen: true, isDeleting: false }
    case 'cancel':
      return state.isDeleting ? state : { ...state, isConfirmOpen: false }
    case 'start':
      return { ...state, isDeleting: true }
    case 'finish':
      return { ...state, isConfirmOpen: false, isDeleting: false }
    default:
      return state
  }
}

/**
 * The delete of a trusted issuer behind a confirmation. A refused delete (e.g. a 409 for an issuer that functions use)
 * shows the backend's message. The unmount aborts a delete in progress.
 * @param {string} projectName
 * @param {{ onDeleted: () => void, onDeleteFailed: (issuer: Object) => void }} options - `onDeleted` is called once the
 * delete ended, whether it succeeded or not, `onDeleteFailed` before it for a refused delete
 */
export const useDeleteTrustedIssuer = (projectName, { onDeleted, onDeleteFailed }) => {
  const [{ issuer, isConfirmOpen, isDeleting }, dispatch] = useReducer(deleteReducer, initialState)
  const reduxDispatch = useDispatch()
  const abortControllerRef = useRef(null)

  useEffect(() => () => abortControllerRef.current?.abort(), [])

  const requestDelete = useCallback(issuerToDelete => {
    dispatch({ type: 'request', issuer: issuerToDelete })
  }, [])

  const cancelDelete = useCallback(() => dispatch({ type: 'cancel' }), [])

  const confirmDelete = useCallback(() => {
    if (!issuer || isDeleting) return

    const abortController = new AbortController()

    abortControllerRef.current = abortController
    dispatch({ type: 'start' })

    projectsApi
      .deleteTrustedIssuer(projectName, issuer.name, { signal: abortController.signal })
      .then(() => showSuccessNotification(reduxDispatch, TEXTS.DELETE_SUCCESS))
      .catch(error => {
        if (!abortController.signal.aborted) {
          showErrorNotification(reduxDispatch, error, TEXTS.DELETE_ERROR)
          onDeleteFailed(issuer)
        }
      })
      .finally(() => {
        if (abortController.signal.aborted) return

        dispatch({ type: 'finish' })
        onDeleted()
      })
  }, [isDeleting, issuer, onDeleteFailed, onDeleted, projectName, reduxDispatch])

  return {
    issuerToDelete: issuer,
    isConfirmOpen,
    isDeleting,
    requestDelete,
    cancelDelete,
    confirmDelete
  }
}
