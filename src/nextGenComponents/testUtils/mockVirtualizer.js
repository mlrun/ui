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
// DataTable virtualizes its rows and jsdom lays out nothing: this virtualizer renders all of them.
// In a test: vi.mock('@tanstack/react-virtual', () => import('<path>/testUtils/mockVirtualizer'))
const ROW_HEIGHT = 48

export const useVirtualizer = ({ count }) => ({
  getVirtualItems: () =>
    Array.from({ length: count }, (_, index) => ({
      index,
      key: index,
      start: index * ROW_HEIGHT,
      end: (index + 1) * ROW_HEIGHT,
      size: ROW_HEIGHT,
      lane: 0
    })),
  getTotalSize: () => count * ROW_HEIGHT,
  measureElement: () => {}
})
