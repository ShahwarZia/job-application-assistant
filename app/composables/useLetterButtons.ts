/** What the buttons on the cards do. If it doesn't work, a message says why and the card stays. */
export function useLetterButtons() {
  const { writeLetter, retryLetter } = useLetters()
  const toast = useToast()

  function tell(problem: string) {
    if (problem) toast.add({ title: 'The letter could not be started', description: problem })
  }
  return {
    write: async (ref: string) => tell(await writeLetter(ref)),
    tryAgain: async (runId: string) => tell(await retryLetter(runId)),
  }
}
