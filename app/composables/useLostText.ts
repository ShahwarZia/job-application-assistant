/** Your text that can't stay in its field. The message waits until you close it, and you can copy the text. */
export function useLostText() {
  const toast = useToast()
  return (text: string, { title = 'This is not saved', about = '' } = {}) => toast.add({
    title, description: about ? `${about}\n${text}` : text, duration: 0,
    ui: { description: 'max-h-60 overflow-y-auto whitespace-pre-line select-text' },
    actions: [{ label: 'Copy it', size: 'lg', variant: 'link', class: 'px-0 text-pencil-200 hover:text-paper active:text-paper', closeOnClick: false, onClick: () => { navigator.clipboard.writeText(text) } }],
  })
}
