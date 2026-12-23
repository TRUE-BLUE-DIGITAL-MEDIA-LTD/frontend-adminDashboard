// Serves TinyMCE from our own site: copies the package to public/assets/libs/tinymce.
// Runs before `npm run dev` and `npm run build`; the copy is git-ignored.
import { cpSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const from = fileURLToPath(new URL("node_modules/tinymce", root));
const to = fileURLToPath(new URL("public/assets/libs/tinymce", root));

rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true, dereference: true });
console.log("TinyMCE copied to public/assets/libs/tinymce");
