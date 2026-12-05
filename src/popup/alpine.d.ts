// @alpinejs/csp ships no type declarations. This is the small part we use.
declare module '@alpinejs/csp' {
  interface AlpineCsp {
    data<T extends object>(name: string, factory: () => T & ThisType<T>): void;
    start(): void;
  }
  const Alpine: AlpineCsp;
  export default Alpine;
}
