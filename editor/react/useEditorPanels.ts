import { useEffect, useState } from "react";

export type EditorPanel = "blocks" | "layers" | "properties";
type OpenPanels = Record<EditorPanel, boolean>;

/** Below this width the floating panels would cover the whole canvas. */
export const NARROW_QUERY = "(max-width: 1023px)";

const ALL_OPEN: OpenPanels = { blocks: true, layers: true, properties: true };
const ALL_CLOSED: OpenPanels = { blocks: false, layers: false, properties: false };

/**
 * Which side panels are open. Wide screens start with all of them open and
 * toggle each on its own; narrow screens start with none and show one at a time.
 */
export function useEditorPanels() {
  const [narrow, setNarrow] = useState(false);
  const [open, setOpen] = useState<OpenPanels>(ALL_OPEN);

  // Read after mount so the first render matches the server's.
  useEffect(() => {
    const media = window.matchMedia?.(NARROW_QUERY);
    if (!media) return;
    const apply = () => {
      setNarrow(media.matches);
      setOpen(media.matches ? ALL_CLOSED : ALL_OPEN);
    };
    if (media.matches) apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const toggle = (panel: EditorPanel) =>
    setOpen((prev) => ({ ...(narrow ? ALL_CLOSED : prev), [panel]: !prev[panel] }));

  return { open, toggle };
}
