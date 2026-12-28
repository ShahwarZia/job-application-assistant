export default defineAppConfig({
  ui: {
    colors: { primary: 'pencil', neutral: 'neutral' },
    button: {
      slots: { base: 'justify-center rounded-lg font-bold cursor-pointer' },
      variants: { size: { xl: { base: 'min-h-13.5 px-6 text-lg' }, lg: { base: 'min-h-11.5 px-4 text-base' } } },
      compoundVariants: [
        { color: 'primary', variant: 'solid', class: 'hover:bg-pencil-700 active:bg-pencil-700' },
        { color: 'neutral', variant: 'outline', class: 'ring-2 ring-ink bg-transparent text-ink not-disabled:hover:bg-ink not-disabled:hover:text-paper' },
      ],
      defaultVariants: { size: 'xl' },
    },
    toast: {
      slots: {
        root: 'bg-ink ring-0 shadow-none py-3 pl-5 pr-3',
        title: 'text-base font-normal text-paper',
        description: 'text-paper/75',
        progress: 'hidden',
        close: 'text-paper/75 hover:text-paper',
      },
    },
  },
})
