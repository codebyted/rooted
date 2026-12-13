// Stand-in for server-only modules. Nothing in the offline app reaches a server.
export function createClient(): never {
  throw new Error("There is no server in the offline app.");
}
