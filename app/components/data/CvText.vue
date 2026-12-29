<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import type { CvPiece } from '~/types'

/**
 * The whole text of your CV. Black parts stay on this PC. Mark a text to hide it too, and click
 * a black part to bring it back.
 */
const pieces = defineModel<CvPiece[]>({ required: true })
const { locked } = defineProps<{ locked: boolean }>()
const isDesk = useIsDesk()
const page = useTemplateRef('page')
const button = useTemplateRef('button')

/** What you have marked: its place in the whole text, and where it ends on the page. */
const marked = ref<{ start: number, end: number, x: number, y: number } | null>(null)

function readMark() {
  marked.value = null
  const selection = getSelection()
  if (locked || !page.value || !selection?.rangeCount || selection.isCollapsed) return
  const range = selection.getRangeAt(0).cloneRange()
  if (!range.intersectsNode(page.value)) return
  // You can start or end outside of the page.
  const all = document.createRange()
  all.selectNodeContents(page.value)
  if (range.compareBoundaryPoints(Range.START_TO_START, all) < 0) range.setStart(all.startContainer, all.startOffset)
  if (range.compareBoundaryPoints(Range.END_TO_END, all) > 0) range.setEnd(all.endContainer, all.endOffset)
  const text = range.toString()
  if (!text.trim()) return
  all.setEnd(range.startContainer, range.startOffset)
  const start = all.toString().length
  const box = [...range.getClientRects()].at(-1)
  const paper = page.value.getBoundingClientRect()
  if (box) marked.value = { start, end: start + text.length, x: box.right - paper.left, y: box.bottom - paper.top }
}
// A phone has no mouse button to release: you pull at the ends of the mark.
useEventListener(document, 'selectionchange', readMark)

/** While you mark with the mouse, there is no button yet. Otherwise it gets under the mouse, and you mark it too. */
const marking = ref(false)
useEventListener(document, 'pointerdown', (event) => { marking.value = event.pointerType === 'mouse' && !button.value?.contains(event.target as Node) })
useEventListener(document, ['pointerup', 'pointercancel'], () => { marking.value = false })

// The mark can end at the lower edge of the window. On a phone, the button always has the same place.
watch(button, (now) => { if (isDesk.value) now?.scrollIntoView({ block: 'nearest' }) })

function hide() {
  if (marked.value) pieces.value = hidePart(pieces.value, marked.value.start, marked.value.end)
  getSelection()?.removeAllRanges()
}

function bringBack(index: number) {
  // A mark that ends in a black part is no click on it.
  if (!locked && getSelection()?.isCollapsed !== false) pieces.value = showPiece(pieces.value, index)
}
</script>

<template>
  <div class="relative">
    <!-- No line break between the tags: here it would be one in the text. -->
    <div ref="page" role="document" aria-label="Text of your CV" lang="de" class="bg-paper px-6.5 py-7.5 font-letter leading-[1.6] wrap-anywhere whitespace-pre-wrap text-letter desk:px-8.5"><template v-for="(piece, i) in pieces" :key="i"><span
      v-if="piece.hidden" role="button" :tabindex="locked ? -1 : 0" :aria-label="`Hidden: ${piece.text}. Show it to the AI`" title="Click to show it to the AI"
      class="cursor-pointer rounded-xs bg-ink box-decoration-clone py-[2px] text-paper hover:bg-pencil-700" @click="bringBack(i)" @keydown.enter.space.prevent="bringBack(i)"
    >{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template></div>
    <!-- It ends where the mark ends, but is never cut off at the left edge. On a phone it stands above
         the lower bar, because the phone puts its own menu next to the mark. -->
    <div
      v-if="marked && !marking"
      class="pointer-events-none flex justify-end max-desk:fixed max-desk:inset-x-4 max-desk:bottom-24 max-desk:z-20 max-desk:w-auto! desk:absolute desk:left-0 desk:mt-1.5 desk:min-w-max"
      :style="{ width: `${marked.x}px`, top: isDesk ? `${marked.y}px` : undefined }"
    >
      <!-- mousedown: otherwise the press takes the mark away before the click. -->
      <span ref="button" class="pointer-events-auto max-desk:w-full" @mousedown.prevent><UButton size="lg" class="shadow-column max-desk:w-full" @click="hide">Hide it from the AI</UButton></span>
    </div>
  </div>
</template>
