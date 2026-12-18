// On the web the browser's own localStorage keeps the sign-in session.
export const sessionStorage: Storage | undefined = globalThis.localStorage;
