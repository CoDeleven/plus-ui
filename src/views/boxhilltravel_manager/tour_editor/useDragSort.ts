/**
 * Tiny drag-to-reorder helper on top of native HTML5 drag and drop (no extra package).
 * Bind `itemProps(index)` on each draggable row; `onMove(from, to)` runs on drop.
 * Every handler stops propagation so nested lists (activities inside a day) don't trigger the outer list.
 */
export const useDragSort = (onMove: (from: number, to: number) => void) => {
  const dragIndex = ref<number | null>(null);
  const overIndex = ref<number | null>(null);

  const reset = () => {
    dragIndex.value = null;
    overIndex.value = null;
  };

  const itemProps = (index: number, enabled = true) => ({
    draggable: enabled,
    onDragstart: (event: DragEvent) => {
      if (!enabled) return;
      event.stopPropagation();
      dragIndex.value = index;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(index));
      }
    },
    onDragover: (event: DragEvent) => {
      if (dragIndex.value === null) return;
      event.preventDefault();
      event.stopPropagation();
      overIndex.value = index;
    },
    onDrop: (event: DragEvent) => {
      if (dragIndex.value === null) return;
      event.preventDefault();
      event.stopPropagation();
      const from = dragIndex.value;
      reset();
      if (from !== index) onMove(from, index);
    },
    onDragend: (event: DragEvent) => {
      event.stopPropagation();
      reset();
    }
  });

  return { dragIndex, overIndex, itemProps };
};
