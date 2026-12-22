/** Ids aleatorios criptográficos (no Math.random). */
export const uid = (prefix = "") => prefix + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
