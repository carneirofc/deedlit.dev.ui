// biome-ignore lint/suspicious/noExplicitAny: modules are loaded by path at run time, so their shape is unknown here.
export function loadSource(...paths: string[]): Promise<Record<string, any>[]>;
