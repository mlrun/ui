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
import { Plus } from 'lucide-react'
import { Button } from 'nextGenComponents'

import NoData from './NoData'

export default {
  title: 'NextGen/NoData',
  component: NoData,
  decorators: [Story => <div style={{ height: 320 }}>{Story()}</div>]
}

export const Default = {}

// An empty state with what to do next: the description and a button to add the first item
export const WithDescriptionAndAction = {
  args: {
    message: 'No trusted issuers yet',
    description:
      "Add your organization's identity provider so functions in this project can accept your users' login tokens.",
    children: (
      <Button>
        <Plus aria-hidden="true" />
        Add issuer
      </Button>
    )
  }
}
