<template>
  <!-- The space around a page. Home doesn't use it for the board, which fills the window.
       On a phone, the bar covers the bottom. On a desktop, the shade is another one than that of
       the menu, or the menu would have no edge. -->
  <div class="w-full flex-1 desk:bg-found">
    <div class="px-5.5 pt-4.5 pb-24 desk:mx-auto desk:max-w-[1564px] desk:pt-11 desk:pr-11 desk:pb-8"><slot /></div>
  </div>
</template>
