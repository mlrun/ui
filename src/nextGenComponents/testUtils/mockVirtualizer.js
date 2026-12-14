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
