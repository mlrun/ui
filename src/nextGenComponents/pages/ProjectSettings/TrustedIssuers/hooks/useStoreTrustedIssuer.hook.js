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
import { useCallback, useEffect, useRef } from 'react'
import { useDispatch } from 'react-redux'

import projectsApi from '../../../../../api/projects-api'
import { TRUSTED_ISSUERS_TEXTS as TEXTS } from '../trustedIssuers.constants'
import { getErrorMsg } from 'igz-controls/utils/common.util'
import { showSuccessNotification } from 'igz-controls/utils/notification.util'

const NOT_SAVED = { isSaved: false, error: '' }

/**
 * The save of a trusted issuer: the same call adds an issuer and replaces an edited one. The form owns the "saving"
 * state, so the hook only reports the outcome. The unmount aborts a save in progress, which then reports nothing.
 * @param {string} projectName
 * @param {boolean} isEditMode - picks the texts of the notification and of the error
 * @returns {(issuer: Object) => Promise<{ isSaved: boolean, error: string }>} `error`: the message of a rejected save
 */
export const useStoreTrustedIssuer = (projectName, isEditMode) => {
  const reduxDispatch = useDispatch()
  const abortControllerRef = useRef(null)

  useEffect(() => () => abortControllerRef.current?.abort(), [])

  return useCallback(
    issuer => {
      const abortController = new AbortController()

      abortControllerRef.current = abortController

      return projectsApi
        .storeTrustedIssuer(projectName, issuer, { signal: abortController.signal })
        .then(() => {
          if (abortController.signal.aborted) return NOT_SAVED

          showSuccessNotification(
            reduxDispatch,
            isEditMode ? TEXTS.EDIT_SUCCESS : TEXTS.ADD_SUCCESS
          )

          return { isSaved: true, error: '' }
        })
        .catch(error =>
          abortController.signal.aborted
            ? NOT_SAVED
            : {
                isSaved: false,
                error: getErrorMsg(error, isEditMode ? TEXTS.EDIT_ERROR : TEXTS.ADD_ERROR)
              }
        )
    },
    [isEditMode, projectName, reduxDispatch]
  )
}
