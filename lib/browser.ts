// jsdom makes window.location.reload non-configurable, so it can't be mocked directly in
// tests (confirmed: Object.defineProperty and jest.spyOn both throw). This seam lets
// error-screen.tsx's "Reload page" button be tested via jest.mock("@/lib/browser").
export function reloadPage(): void {
  window.location.reload();
}
