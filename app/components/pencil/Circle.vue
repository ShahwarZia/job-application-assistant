<template>
  <!-- A number with a circle drawn around it: here it is your turn. -->
  <span class="relative inline-grid h-10 w-9.5 place-items-center text-primary desk:h-11.5 desk:w-11">
    <svg viewBox="0 0 36 34" aria-hidden="true" fill="none" class="absolute -top-0.5 -left-[3px] h-10.5 w-11 desk:h-12 desk:w-12.5">
      <path d="M23 3C12 1 3 8 3 18c0 9 8 14 17 13 9-1 14-8 13-16C32 8 25 3 15 5" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" />
    </svg>
    <slot />
  </span>
</template>
