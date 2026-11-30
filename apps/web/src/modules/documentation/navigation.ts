let flush: (() => Promise<boolean>) | null = null
export function registerDocumentationFlush(handler: () => Promise<boolean>) {
  flush = handler
  return () => { if (flush === handler) flush = null }
}
export async function flushDocumentation() { return flush ? flush() : true }
