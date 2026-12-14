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
import { FORBIDDEN_ERROR_STATUS_CODE } from 'igz-controls/constants'
import { getErrorMsg } from 'igz-controls/utils/common.util'
import { showErrorNotification } from 'igz-controls/utils/notification.util'

const initialState = { isLoading: true, issuers: [], error: '' }

// A reload keeps the issuers: the table stays under the loader. A failed fetch drops them: the list is unknown
const issuersReducer = (state, action) => {
  switch (action.type) {
    case 'request':
      return { ...state, isLoading: true, error: '' }
    case 'success':
      return { isLoading: false, issuers: action.issuers, error: '' }
    case 'failure':
      return { isLoading: false, issuers: [], error: action.error }
    default:
      return state
  }
}

/**
 * The trusted issuers of a project, fetched on mount. A new fetch aborts the one in progress, and so does the unmount.
 * @param {string} projectName
 * @returns {{ issuers: Object[], isLoading: boolean, error: string, refetch: () => Promise<void> }}
 */
export const useTrustedIssuers = projectName => {
  const [{ isLoading, issuers, error }, dispatch] = useReducer(issuersReducer, initialState)
  const reduxDispatch = useDispatch()
  const abortControllerRef = useRef(null)

  const refetch = useCallback(
    function fetchIssuers() {
      abortControllerRef.current?.abort()

      const abortController = new AbortController()

      abortControllerRef.current = abortController
      dispatch({ type: 'request' })

      return projectsApi
        .getTrustedIssuers(projectName, { signal: abortController.signal })
        .then(response => dispatch({ type: 'success', issuers: response.data ?? [] }))
        .catch(fetchError => {
          if (abortController.signal.aborted) return

          const message =
            fetchError.response?.status === FORBIDDEN_ERROR_STATUS_CODE
              ? TEXTS.PERMISSION_DENIED
              : getErrorMsg(fetchError, TEXTS.FETCH_ERROR)

          dispatch({ type: 'failure', error: message })
          showErrorNotification(reduxDispatch, fetchError, '', message, () => fetchIssuers())
        })
    },
    [projectName, reduxDispatch]
  )

  useEffect(() => {
    refetch()

    return () => abortControllerRef.current?.abort()
  }, [refetch])

  return { issuers, isLoading, error, refetch }
}
