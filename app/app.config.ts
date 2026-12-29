export default defineAppConfig({
  ui: {
    // No red: the design has none. The green pencil marks what needs you, also a wrong field.
    colors: { primary: 'pencil', neutral: 'neutral', error: 'pencil' },
    button: {
      slots: { base: 'justify-center rounded-lg font-bold cursor-pointer' },
      variants: { size: { xl: { base: 'min-h-13.5 px-6 text-lg' }, lg: { base: 'min-h-11.5 px-4 text-base' } } },
      compoundVariants: [
        { color: 'primary', variant: 'solid', class: 'hover:bg-pencil-700 active:bg-pencil-700' },
        { color: 'neutral', variant: 'outline', class: 'ring-2 ring-ink bg-transparent text-ink not-disabled:hover:bg-ink not-disabled:hover:text-paper' },
      ],
      defaultVariants: { size: 'xl' },
    },
    // The fields of a form are white and as high as a button. The outline shows where you are.
    formField: { slots: { label: 'font-normal text-ink', container: 'mt-1.5', error: 'font-bold text-ink' }, defaultVariants: { size: 'xl' } },
    input: {
      slots: { base: 'min-h-13.5 rounded-lg focus-visible:outline-2 focus-visible:outline-primary' },
      variants: { variant: { none: 'bg-paper' }, size: { xl: { base: 'px-4.5 text-base' } } },
      defaultVariants: { size: 'xl', variant: 'none' },
    },
    inputTags: {
      slots: {
        base: 'min-h-13.5 rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-primary',
        item: 'rounded-md bg-found py-1.5 pr-1.5 pl-3 font-normal ring-0',
        itemDelete: 'cursor-pointer p-1 text-soft hover:bg-transparent hover:text-ink',
        input: 'min-w-24 px-2 placeholder:text-closed',
      },
      variants: { variant: { none: 'bg-paper' }, size: { xl: { base: 'px-2.5 text-base', item: 'text-base' } } },
      defaultVariants: { size: 'xl', variant: 'none' },
    },
    select: {
      slots: {
        base: 'min-h-13.5 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-primary',
        trailingIcon: 'text-ink',
        content: 'max-h-80 rounded-lg bg-paper ring-ink/15',
        item: 'data-highlighted:not-data-disabled:before:bg-found',
      },
      variants: { variant: { none: 'bg-paper' }, size: { xl: { base: 'px-4.5 text-base' } } },
      defaultVariants: { size: 'xl', variant: 'none' },
    },
    switch: {
      slots: { base: 'cursor-pointer data-[state=unchecked]:bg-line', thumb: 'bg-paper shadow-none', label: 'cursor-pointer font-normal' },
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
