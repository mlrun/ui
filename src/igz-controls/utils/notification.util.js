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

import { setNotification } from '../reducers/notificationReducer'
import { getErrorMsg } from './common.util'
import { FORBIDDEN_ERROR_STATUS_CODE } from '../constants'

/**
 * Shows the success notification of a request.
 * @param {Function} dispatch - The Redux dispatch.
 * @param {string} message - The notification's text.
 */
export const showSuccessNotification = (dispatch, message) =>
  dispatch(setNotification({ status: 200, id: Math.random(), message }))

/**
 * Shows the error notification of a failed request.
 * @param {Function} dispatch - The Redux dispatch.
 * @param {Object} error - The error of the request.
 * @param {string} defaultErrorMsg - Shown when the error has no message of its own.
 * @param {string} [customErrorMsg] - Shown instead of the error's message.
 * @param {Function|null} [retryCallback] - Adds a Retry button (not for a 403).
 * @param {Function|null} [showNotificationCallback] - Called with the shown message.
 */
export const showErrorNotification = (
  dispatch,
  error,
  defaultErrorMsg,
  customErrorMsg,
  retryCallback = null,
  showNotificationCallback = null
) => {
  const errorMessage = customErrorMsg || getErrorMsg(error, defaultErrorMsg)
  const notificationData = {
    status: error?.response?.status || 400,
    id: Math.random(),
    message: errorMessage,
    error
  }

  if (retryCallback && error?.response?.status !== FORBIDDEN_ERROR_STATUS_CODE) {
    notificationData.retry = retryCallback
  }

  showNotificationCallback?.(errorMessage)
  dispatch(setNotification(notificationData))
}
