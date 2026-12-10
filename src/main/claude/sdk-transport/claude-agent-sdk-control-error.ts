export class ClaudeControlRequestError extends Error {
  constructor(
    readonly subtype: string,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options)
    this.name = 'ClaudeControlRequestError'
  }
}
