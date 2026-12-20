import type { Chapter, ContentBundle, StoryNode } from "./schemas";

export function getChapter(content: ContentBundle, id: string): Chapter | undefined {
  return content.chapters.find((c) => c.id === id);
}

export function getNode(content: ContentBundle, chapterId: string, nodeId: string): StoryNode | undefined {
  const ch = getChapter(content, chapterId);
  if (!ch) return undefined;
  return ch.nodes.find((n) => n.id === (nodeId === "start" ? ch.start : nodeId));
}

/** Siguiente capítulo tras completar uno (orden del array). */
export function nextChapter(content: ContentBundle, chapterId: string): Chapter | undefined {
  const i = content.chapters.findIndex((c) => c.id === chapterId);
  return i >= 0 ? content.chapters[i + 1] : undefined;
}

/** Comprueba que todos los saltos de un capítulo apuntan a nodos que existen. */
export function validateChapter(ch: Chapter): string[] {
  const ids = new Set(ch.nodes.map((n) => n.id));
  const errors: string[] = [];
  if (!ids.has(ch.start)) errors.push(`${ch.id}: start "${ch.start}" no existe`);
  for (const n of ch.nodes) {
    if (n.next && !ids.has(n.next)) errors.push(`${ch.id}/${n.id}: next "${n.next}" no existe`);
    for (const c of n.choices ?? []) if (!ids.has(c.next)) errors.push(`${ch.id}/${n.id}: choice → "${c.next}" no existe`);
    if (n.type !== "end" && !n.next && !(n.choices?.length)) errors.push(`${ch.id}/${n.id}: nodo sin salida`);
  }
  return errors;
}
