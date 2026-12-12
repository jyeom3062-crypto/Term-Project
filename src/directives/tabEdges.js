// 확대율에 따라 scrollLeft는 소수이고 scrollWidth와 clientWidth는 각각 반올림된다.
const tolerance = 2;
const cleanup = new WeakMap();

export const vTabEdges = {
    mounted(root) {
        const viewport = root.querySelector('.p-tablist-content');
        const list = root.querySelector('[role="tablist"]');
        if (!viewport || !list) return;

        function update() {
            const left = Math.abs(viewport.scrollLeft);
            const remaining = viewport.scrollWidth - viewport.clientWidth - left;
            root.toggleAttribute('data-at-start', left <= tolerance);
            root.toggleAttribute('data-at-end', remaining <= tolerance);
        }

        const observer = new ResizeObserver(update);
        observer.observe(viewport);
        observer.observe(list);
        viewport.addEventListener('scroll', update, { passive: true });
        update();
        cleanup.set(root, () => {
            observer.disconnect();
            viewport.removeEventListener('scroll', update);
        });
    },
    unmounted(root) {
        cleanup.get(root)?.();
        cleanup.delete(root);
    }
};
