// Builder records share the public shell but live outside the (public) group
// so no loading.tsx boundary streams before the record resolves. An unknown
// or private handle must answer with a real 404 status, not a streamed 200.
export { default } from "../(public)/layout";
