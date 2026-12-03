/**
 * An id for an item of a list kept in preferences. Not `crypto.randomUUID`: browsers only have it
 * on https and localhost, and the app is often opened by a LAN address.
 */
export const newId = () => crypto.getRandomValues(new Uint32Array(3)).join("-");
