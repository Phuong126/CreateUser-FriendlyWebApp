// nlp.js không kèm kiểu TypeScript; khai báo tối thiểu phần app dùng.
declare module '@nlpjs/core' {
  export function containerBootstrap(...args: unknown[]): Promise<{ use(plugin: unknown): void; get(name: string): any }>
}
declare module '@nlpjs/nlp' {
  export const Nlp: unknown
}
declare module '@nlpjs/lang-en-min' {
  export const LangEn: unknown
}
