export class ProgenyError extends Error {
  /** Dotted field path of the (first) problem; "" for the document as a whole. */
  path: string;

  constructor(message: string, path = "") {
    super(message);
    this.name = "ProgenyError";
    this.path = path;
  }
}

export const NOT_AN_OBJECT = "Character must be a JSON object";
