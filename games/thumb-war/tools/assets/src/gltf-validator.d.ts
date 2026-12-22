declare module 'gltf-validator' {
  type Message = { code: string; message: string; severity: 0 | 1 | 2 | 3; pointer?: string };
  const validator: { validateBytes(b: Uint8Array, o?: { maxIssues?: number }): Promise<{ issues: { numErrors: number; messages: Message[] } }> };
  export default validator;
}
