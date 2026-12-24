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

import nuclioApi from '../../../../../api/nuclio'
import { REQUEST_STATUS } from '../trustedIssuers.constants'

// issuer name -> { status, count }
const usageReducer = (state, action) => {
  switch (action.type) {
    case 'keep':
      return Object.fromEntries(
        action.names.filter(name => state[name]).map(name => [name, state[name]])
      )
    case 'request':
      // a count read again (e.g. after a refused delete) may be stale: Delete waits for the new one
      return { ...state, [action.name]: { status: REQUEST_STATUS.LOADING, count: null } }
    case 'success':
      return { ...state, [action.name]: { status: REQUEST_STATUS.LOADED, count: action.count } }
    case 'failure':
      return { ...state, [action.name]: { status: REQUEST_STATUS.ERROR, count: null } }
    default:
      return state
  }
}

/**
 * The number of the functions that use each issuer: one request per issuer to the Nuclio dashboard, each with its own
 * state and abort controller, so the table never waits for them. A new issuer is read when it appears; a removed one
 * has its request aborted; the unmount aborts them all. The tab is mounted per project, so the project doesn't change.
 * @param {string} projectName
 * @param {string[]} issuerNames
 * @returns {{ usageByName: Object<string, { status: string, count: number|null }>, retryUsage: (name: string) => void }}
 */
export const useIssuersUsage = (projectName, issuerNames) => {
  const [usageByName, dispatch] = useReducer(usageReducer, {})
  // the request in progress of each issuer, and the issuers already read
  const abortControllersRef = useRef(new Map())
  const requestedNamesRef = useRef(new Set())
  const namesKey = issuerNames.join('\n')

  const retryUsage = useCallback(
    name => {
      const abortControllers = abortControllersRef.current

      abortControllers.get(name)?.abort()

      const abortController = new AbortController()

      abortControllers.set(name, abortController)
      requestedNamesRef.current.add(name)
      dispatch({ type: 'request', name })

      nuclioApi
        .getTrustedIssuerFunctionsCount(projectName, name, { signal: abortController.signal })
        .then(({ data }) => {
          if (!Number.isInteger(data?.count))
            throw new Error('No number of functions in the response')

          return { type: 'success', name, count: data.count }
        })
        .catch(() => ({ type: 'failure', name }))
        .then(action => {
          if (abortController.signal.aborted) return

          abortControllers.delete(name)
          dispatch(action)
        })
    },
    [projectName]
  )

  useEffect(() => {
    const abortControllers = abortControllersRef.current
    const requestedNames = requestedNamesRef.current

    return () => {
      abortControllers.forEach(abortController => abortController.abort())
      abortControllers.clear()
      // a remount (e.g. by StrictMode) reads them again
      requestedNames.clear()
    }
  }, [])

  useEffect(() => {
    const names = namesKey ? namesKey.split('\n') : []
    const nameSet = new Set(names)
    const abortControllers = abortControllersRef.current
    const requestedNames = requestedNamesRef.current

    abortControllers.forEach((abortController, name) => {
      if (!nameSet.has(name)) {
        abortController.abort()
        abortControllers.delete(name)
      }
    })
    requestedNames.forEach(name => {
      if (!nameSet.has(name)) requestedNames.delete(name)
    })
    dispatch({ type: 'keep', names })
    names.filter(name => !requestedNames.has(name)).forEach(retryUsage)
  }, [namesKey, retryUsage])

  return { usageByName, retryUsage }
}
