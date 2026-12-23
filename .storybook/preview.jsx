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
import React from 'react'
import { Provider } from 'react-redux'

import 'igz-controls/scss/common.scss'
import '../src/scss/main.scss'
import '../src/tailwind.css'
// Same Prism grammars that src/App.jsx registers for the app
import 'prismjs'
import 'prismjs/components/prism-yaml.min.js'
import 'prismjs/components/prism-json.min.js'
import 'prismjs/components/prism-python.min.js'

import toolkitStore from '../src/store/toolkitStore'

export const decorators = [
  Story => (
    <Provider store={toolkitStore}>
      {/* `ml-app` and `mlrun-tw-scope` scope mlrun's styles and Tailwind utilities, as in App.jsx */}
      <div className="ml-app mlrun-tw-scope">
        <Story />
      </div>
    </Provider>
  )
]
