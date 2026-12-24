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
import { Form } from 'react-final-form'
import { FormInputField, getValidationRules } from 'nextGenComponents'

import CollapsibleSection from './CollapsibleSection'

export default {
  title: 'NextGen/CollapsibleSection',
  component: CollapsibleSection,
  args: {
    title: 'Advanced',
    children: <p className="m-0">The content of the section.</p>
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['boxed', 'plain'] }
  },
  decorators: [Story => <div style={{ maxWidth: 480 }}>{Story()}</div>]
}

export const Boxed = {}

export const Plain = {
  args: { variant: 'plain' }
}

// The field stays mounted while collapsed, so an invalid value still fails the form, as in the trusted issuer dialog
export const PlainKeepMounted = {
  args: {
    variant: 'plain',
    keepMounted: true,
    defaultOpen: true,
    children: (
      <FormInputField
        name="jwks_url"
        label="JWKS URL"
        placeholder="JWKS URL"
        hint="Only needed if the IdP doesn't publish standard discovery."
        validationRules={getValidationRules('project.trustedIssuer.url')}
      />
    )
  },
  decorators: [
    Story => (
      <Form onSubmit={() => {}}>
        {({ invalid }) => (
          <>
            {Story()}
            <p className="m-0 mt-4 text-sm">The form is {invalid ? 'invalid' : 'valid'}</p>
          </>
        )}
      </Form>
    )
  ]
}
