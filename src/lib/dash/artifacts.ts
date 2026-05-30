import type { Artifact, ArtifactKind } from "./types";

const PREVIEW_LANGS = new Set(["html", "htm", "svg"]);

const RX_IMG = /\.(png|jpe?g|gif|webp|svg|avif)(\?[^)\s"']*)?$/i;
const RX_VID = /\.(mp4|webm|mov|m4v)(\?[^)\s"']*)?$/i;
const RX_AUD = /\.(mp3|wav|ogg|m4a|aac)(\?[^)\s"']*)?$/i;

function mediaKind(url: string): ArtifactKind | null {
  if (url.startsWith("data:image") || RX_IMG.test(url)) return "image";
  if (url.startsWith("data:video") || RX_VID.test(url)) return "video";
  if (url.startsWith("data:audio") || RX_AUD.test(url)) return "audio";
  return null;
}

function langKind(lang: string): ArtifactKind {
  if (PREVIEW_LANGS.has(lang)) return "html";
  if (lang === "md" || lang === "markdown" || lang === "txt" || lang === "text")
    return "doc";
  return "code";
}

const EXT: Record<string, string> = {
  html: "html", htm: "html", svg: "svg", css: "css",
  js: "js", javascript: "js", jsx: "jsx",
  ts: "ts", typescript: "ts", tsx: "tsx",
  python: "py", py: "py", json: "json", yaml: "yaml", yml: "yml",
  bash: "sh", sh: "sh", sql: "sql", md: "md", markdown: "md",
  go: "go", rust: "rs", java: "java", c: "c", cpp: "cpp",
};

/**
 * Extract code/document artifacts from streamed assistant markdown.
 * Stable IDs by index so the UI doesn't lose selection while streaming.
 */
export function parseArtifacts(
  content: string,
  includeOpen = false
): Artifact[] {
  const out: Artifact[] = [];
  const fence = /```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = fence.exec(content)) !== null) {
    const lang = (m[1] || "text").toLowerCase();
    const code = m[2].replace(/\n$/, "");
    if (!code.trim()) continue;

    // Title hint: a bold filename or heading on the line just before the fence
    const before = content.slice(0, m.index).trimEnd();
    const lastLine = before.split("\n").slice(-1)[0]?.trim() ?? "";
    let title = "";
    const fileMatch = lastLine.match(/\*\*([\w.\-/]+\.\w+)\*\*|`([\w.\-/]+\.\w+)`/);
    if (fileMatch) title = fileMatch[1] || fileMatch[2];
    else if (/^#{1,4}\s+/.test(lastLine)) title = lastLine.replace(/^#{1,4}\s+/, "");

    const ext = EXT[lang] ?? "txt";
    if (!title) title = `artifact-${i + 1}.${ext}`;

    out.push({
      id: `art-${i}`,
      title,
      lang,
      code,
      kind: langKind(lang),
      previewable: PREVIEW_LANGS.has(lang),
    });
    i++;
  }

  // Live render: an UNCLOSED trailing fence (still streaming) becomes a
  // partial artifact so the preview builds token-by-token, not only when
  // the agent finishes the block.
  if (includeOpen) {
    const noClosed = content.replace(
      /```[a-zA-Z0-9_+-]*[ \t]*\n[\s\S]*?```/g,
      ""
    );
    const open = noClosed.match(
      /```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*)$/
    );
    if (open && open[2] && open[2].trim()) {
      const lang = (open[1] || "text").toLowerCase();
      const ext = EXT[lang] ?? "txt";
      out.push({
        id: `art-${i}`,
        title: `Building… (${ext})`,
        lang,
        code: open[2].replace(/\n$/, ""),
        kind: langKind(lang),
        previewable: PREVIEW_LANGS.has(lang),
      });
      i++;
    }
  }

  // Generated media (image/video/audio) — markdown images + bare/asset URLs.
  // Works the moment a gen API returns a URL; no faking until then.
  const seen = new Set<string>();
  const pushMedia = (url: string, alt?: string) => {
    const clean = url.trim();
    if (!clean || seen.has(clean)) return;
    const k = mediaKind(clean);
    if (!k) return;
    seen.add(clean);
    out.push({
      id: `art-${out.length}`,
      title: alt?.trim() || `${k}-${out.length + 1}`,
      lang: k,
      code: "",
      url: clean,
      kind: k,
      previewable: true,
    });
  };
  let mm: RegExpExecArray | null;
  const mdImg = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  while ((mm = mdImg.exec(content)) !== null) pushMedia(mm[2], mm[1]);
  const tagSrc = /<(?:img|video|audio|source)[^>]*\bsrc=["']([^"']+)["']/gi;
  while ((mm = tagSrc.exec(content)) !== null) pushMedia(mm[1]);
  const bareUrl = /\bhttps?:\/\/[^\s)"'<>]+/g;
  while ((mm = bareUrl.exec(content)) !== null) pushMedia(mm[0]);

  return out;
}

/** Strip fenced blocks so the prose pane shows narration only. */
export function stripArtifacts(content: string): string {
  return content
    .replace(/```[a-zA-Z0-9_+-]*[ \t]*\n[\s\S]*?```/g, "\n_(building → preview)_\n")
    // collapse an unterminated trailing fence too (live streaming)
    .replace(/```[a-zA-Z0-9_+-]*[ \t]*\n[\s\S]*$/g, "\n_(building → preview)_\n")
    .trim();
}

export function downloadArtifact(a: Artifact) {
  const el = document.createElement("a");
  if (a.url) {
    el.href = a.url;
    el.download = a.title;
    el.target = "_blank";
    el.click();
    return;
  }
  const blob = new Blob([a.code], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  el.href = url;
  el.download = a.title;
  el.click();
  URL.revokeObjectURL(url);
}
