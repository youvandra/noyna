declare module "virtual:docs" {
  export const docs: import("./compile").Docs;
}
declare module "virtual:docs-search" {
  export const index: import("./compile").Entry[];
}
