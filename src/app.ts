export function initializeApp(): void {
  const app = document.querySelector<HTMLDivElement>('#app')

  if (!app) {
    throw new Error('Application root element #app was not found.')
  }

  app.innerHTML = '<h1>TicketFlow</h1>'
}
