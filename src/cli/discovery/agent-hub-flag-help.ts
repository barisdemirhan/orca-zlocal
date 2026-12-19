// Agent Hub command flags, kept apart so upstream's help table stays under its line budget.
export const AGENT_HUB_FLAG_HELP: Record<string, Record<string, string>> = {
  'hub ask': {
    timeout: '--timeout <duration>   Question lifetime on the host (default 30m)',
    wait: '--wait <duration>      CLI blocking time (default 100s, maximum --timeout)',
    resume: '--resume <requestId>   Wait again for the same question and its original deadline'
  },
  'hub mirror add': {
    into: '--into <handle>        Add the tab to the card that shows this terminal'
  }
}
