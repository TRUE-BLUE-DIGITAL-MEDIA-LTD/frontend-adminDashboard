import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const root = join(__dirname, "..");

// A plugin that TinyMCE no longer ships is a 404 for every editor on the page.
it.each(["components/common/TextEditor.tsx", "components/simCard/showMessage.tsx"])(
  "%s loads only plugins that TinyMCE ships",
  (file) => {
    const list = readFileSync(join(root, file), "utf8").match(/plugins: \[([^\]]*)\]/)![1];
    const plugins = [...list.matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(plugins.length).toBeGreaterThan(0);
    const missing = plugins.filter((p) => !existsSync(join(root, "node_modules/tinymce/plugins", p, "plugin.min.js")));
    expect(missing).toEqual([]);
  },
);
