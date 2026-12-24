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

const NO_DATA_DEFAULT_MESSAGE = 'No data to show'

// `description` and `children` (e.g. a button to add the first item) are shown under the message
const NoData = ({ children, description = '', message }) => {
  return (
    <div
      data-testid="no-data"
      className="flex flex-1 flex-col items-center justify-center gap-2 w-full h-full min-h-[150px] text-center wrap-break-word"
    >
      <h3
        className={`font-bold text-igz-primary ${description ? 'm-0 text-xl leading-normal' : 'text-lg'}`}
      >
        {message || NO_DATA_DEFAULT_MESSAGE}
      </h3>
      {description && (
        <p
          className="m-0 max-w-[720px] text-[15px] text-igz-primary"
          data-testid="no-data-description"
        >
          {description}
        </p>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

NoData.propTypes = {
  children: PropTypes.node,
  description: PropTypes.string,
  message: PropTypes.string
}

export default NoData
