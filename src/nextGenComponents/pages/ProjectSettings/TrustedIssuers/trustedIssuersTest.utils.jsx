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
import PropTypes from 'prop-types'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Provider } from 'react-redux'
import { TooltipProvider } from 'nextGenComponents'

// The issuers as the MLRun API returns them: the unset optional fields are null
export const testIssuers = [
  {
    name: 'partner-acme',
    issuer_url: 'https://auth.acme.io',
    jwks_url: null,
    audiences: null,
    identity_claim: null
  },
  {
    name: 'bank-customers',
    issuer_url: 'https://login.bank.com',
    jwks_url: null,
    audiences: ['ecliptos-agent-api'],
    identity_claim: 'email'
  }
]

// The number of the functions that use each issuer, as the Nuclio dashboard counts them
export const testUsedByCounts = { 'bank-customers': 3, 'partner-acme': 0 }

// A Redux store that only records the dispatched actions (the notifications)
const createTestStore = dispatch => ({ dispatch, getState: () => ({}), subscribe: () => () => {} })

// For a hook's test: renderHook(() => useHook(), { wrapper: createStoreWrapper(dispatch) })
export const createStoreWrapper = dispatch => {
  const StoreWrapper = ({ children }) => (
    <Provider store={createTestStore(dispatch)}>{children}</Provider>
  )

  StoreWrapper.propTypes = { children: PropTypes.node.isRequired }

  return StoreWrapper
}

// The app's providers: Redux, the router with the project in the path, the tooltips. Returns the router too
export const renderWithProviders = (element, dispatch = () => {}) => {
  const router = createMemoryRouter(
    [
      { path: '/projects', element: null },
      { path: '/projects/:projectName/settings/:pageTab', element }
    ],
    { initialEntries: ['/projects', '/projects/default/settings/trusted-issuers'] }
  )
  const result = render(
    <Provider store={createTestStore(dispatch)}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </Provider>
  )

  return { ...result, router }
}
